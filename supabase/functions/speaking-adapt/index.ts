import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts'
import { adaptQuestion, type AdaptConversationTurn } from '../_shared/openrouter.ts'
import { clientIp, rateLimit } from '../_shared/rateLimit.ts'
import { requireUser } from '../_shared/supabase.ts'

const toTrimmedString = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

const normalizeHistory = (history: unknown): AdaptConversationTurn[] => {
  if (!Array.isArray(history)) return []
  return history
    .map((turn) => {
      const record = turn as { question?: unknown; answer?: unknown }
      const question = toTrimmedString(record?.question)
      const answer = toTrimmedString(record?.answer)
      if (!question && !answer) return null
      return { question, answer }
    })
    .filter((turn): turn is AdaptConversationTurn => turn !== null)
    .slice(-6)
}

Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405)

  const auth = await requireUser(req)
  if (!auth.ok) return auth.response

  const ip = clientIp(req)
  if (!rateLimit(`speaking-adapt:${auth.user.id}:${ip}`, 60)) {
    return errorResponse('Rate limit exceeded', 429)
  }

  try {
    const body = await req.json()
    const currentAnswer = toTrimmedString(body.currentAnswer)
    const currentQuestion = toTrimmedString(body.currentQuestion)
    const nextQuestion = toTrimmedString(body.nextQuestion)
    const topic = toTrimmedString(body.topic) || undefined
    const partRaw = body.part
    const part = typeof partRaw === 'number' ? partRaw : Number(partRaw)
    const history = normalizeHistory(body.history)

    if (!currentAnswer || !nextQuestion || !Number.isFinite(part) || part <= 0) {
      return errorResponse('Missing required fields', 400)
    }

    const adaptedQuestion = await adaptQuestion(currentAnswer, nextQuestion, part, topic, {
      currentQuestion: currentQuestion || undefined,
      history,
    })

    return jsonResponse({ adaptedQuestion })
  } catch (error) {
    console.error('Error adapting speaking question:', error)
    const message = error instanceof Error ? error.message : 'Internal Server Error'
    return errorResponse(message, 500)
  }
})

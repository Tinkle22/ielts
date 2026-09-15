import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts'
import { checkLimits } from '../_shared/limits.ts'
import { evaluateEssay } from '../_shared/openrouter.ts'
import { handleAIError, isAIError, logAIError } from '../_shared/ai.ts'
import { clientIp, rateLimit } from '../_shared/rateLimit.ts'
import { requireUser } from '../_shared/supabase.ts'

Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405)

  const auth = await requireUser(req)
  if (!auth.ok) return auth.response

  const ip = clientIp(req)
  if (!rateLimit(`writing-evaluate:${auth.user.id}:${ip}`, 40)) {
    return errorResponse('Rate limit exceeded', 429)
  }

  try {
    const { allowed, usage } = await checkLimits(auth.supabase, auth.user.id, 'writing')
    if (!allowed) {
      return jsonResponse(
        { error: 'Subscription limit reached', code: 'LIMIT_REACHED', usage },
        403,
      )
    }

    let payload: { essayText?: string; targetBand?: string; prompt?: string; questionId?: string }
    try {
      payload = await req.json()
    } catch {
      return errorResponse('Invalid JSON payload', 400)
    }

    const essayText = payload?.essayText ?? ''
    const targetBand = payload?.targetBand ?? '7.0'
    const prompt = payload?.prompt ?? ''
    const questionId = typeof payload?.questionId === 'string' ? payload.questionId : null

    if (!essayText || essayText.split(/\s+/).length < 250) {
      return errorResponse('Essay must be at least 250 words', 400)
    }

    const evaluation = await evaluateEssay(essayText, targetBand, prompt)
    const { data: submission, error: saveError } = await auth.supabase
      .from('writing_submissions')
      .insert({
        user_id: auth.user.id,
        essay: essayText,
        overall_band: evaluation.overall_band,
        task_response: evaluation.task_response,
        coherence_cohesion: evaluation.coherence_cohesion,
        lexical_resource: evaluation.lexical_resource,
        grammar_accuracy: evaluation.grammar_accuracy,
        feedback: { ...evaluation, prompt, question_id: questionId },
      })
      .select()
      .single()

    if (saveError) {
      console.error('Database save failed:', saveError)
      return errorResponse('Failed to save results', 500)
    }

    return jsonResponse({ submissionId: submission.id })
  } catch (error) {
    if (isAIError(error)) {
      logAIError('Writing evaluation handler error', error)
      const mapped = handleAIError(error)
      return errorResponse(mapped.error, mapped.status, { code: mapped.code })
    }
    console.error('Evaluation handler error:', error)
    return errorResponse('Internal Server Error', 500)
  }
})

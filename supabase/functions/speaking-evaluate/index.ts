import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts'
import { checkLimits } from '../_shared/limits.ts'
import { evaluateSpeaking } from '../_shared/openrouter.ts'
import { handleAIError, isAIError, logAIError, transcribeAudio } from '../_shared/ai.ts'
import { clientIp, rateLimit } from '../_shared/rateLimit.ts'
import { requireUser } from '../_shared/supabase.ts'

Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405)

  const auth = await requireUser(req)
  if (!auth.ok) return auth.response

  const ip = clientIp(req)
  if (!rateLimit(`speaking-evaluate:${auth.user.id}:${ip}`, 40)) {
    return errorResponse('Rate limit exceeded', 429)
  }

  try {
    const formData = await req.formData()
    const mode = formData.get('mode')
    const targetBand = String(formData.get('targetBand') ?? '7.0')
    const topic = String(formData.get('topic') ?? '')
    const part = String(formData.get('part') ?? '')

    if (mode === 'finalize_session' || (!mode && formData.get('audio'))) {
      const { allowed, usage } = await checkLimits(auth.supabase, auth.user.id, 'speaking')
      if (!allowed) {
        return jsonResponse(
          { error: 'Subscription limit reached', code: 'LIMIT_REACHED', usage },
          403,
        )
      }
    }

    const audioEntry = formData.get('audio')

    if (mode === 'transcribe') {
      if (!(audioEntry instanceof File) && !(audioEntry instanceof Blob)) {
        return errorResponse('No audio file provided', 400)
      }
      const blob = audioEntry as Blob
      const filename = audioEntry instanceof File ? audioEntry.name || 'recording.webm' : 'recording.webm'
      const transcript = await transcribeAudio(blob, filename)
      return jsonResponse({ transcript: transcript || '' })
    }

    if (mode === 'finalize_session') {
      const sessionDataStr = String(formData.get('sessionData') ?? '')
      if (!sessionDataStr) return errorResponse('No session data', 400)
      const sessionData = JSON.parse(sessionDataStr) as Array<{ question: string; answer: string }>
      const fullTranscript = sessionData
        .map((item) => `Examiner: ${item.question}\nCandidate: ${item.answer}`)
        .join('\n\n')

      const evaluation = await evaluateSpeaking(fullTranscript, targetBand, topic, part)
      const { data: submission, error: saveError } = await auth.supabase
        .from('speaking_submissions')
        .insert({
          user_id: auth.user.id,
          transcript: fullTranscript,
          overall_band: evaluation.overall_band,
          fluency: evaluation.fluency,
          pronunciation: evaluation.pronunciation,
          grammar: evaluation.grammar,
          vocabulary: evaluation.vocabulary,
          feedback: evaluation,
        })
        .select()
        .single()

      if (saveError) console.error('DB Save Error:', saveError)
      return jsonResponse({ submissionId: submission?.id, evaluation })
    }

    if (!(audioEntry instanceof File) && !(audioEntry instanceof Blob)) {
      return errorResponse('No audio file provided', 400)
    }

    const blob = audioEntry as Blob
    const filename = audioEntry instanceof File ? audioEntry.name || 'recording.webm' : 'recording.webm'
    const transcript = await transcribeAudio(blob, filename)
    if (!transcript || transcript.trim().length === 0) {
      return errorResponse('Could not transcribe audio. Please speak clearly.', 400)
    }

    const evaluation = await evaluateSpeaking(transcript, targetBand, topic, part)
    const { data: submission, error: saveError } = await auth.supabase
      .from('speaking_submissions')
      .insert({
        user_id: auth.user.id,
        transcript,
        overall_band: evaluation.overall_band,
        fluency: evaluation.fluency,
        pronunciation: evaluation.pronunciation,
        grammar: evaluation.grammar,
        vocabulary: evaluation.vocabulary,
        feedback: evaluation,
      })
      .select()
      .single()

    if (saveError) console.error('Database save failed:', saveError)
    return jsonResponse({ submissionId: submission?.id, transcript, evaluation })
  } catch (error) {
    if (isAIError(error)) {
      logAIError('Speaking evaluation handler error', error)
      const mapped = handleAIError(error)
      return errorResponse(mapped.error, mapped.status, { code: mapped.code })
    }
    console.error('Speaking evaluation handler error:', error)
    return errorResponse('Internal Server Error', 500)
  }
})

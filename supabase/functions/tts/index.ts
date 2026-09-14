import { corsHeaders, errorResponse, handleCors } from '../_shared/cors.ts'
import { generateSpeech, handleAIError, isAIError, logAIError } from '../_shared/ai.ts'
import { clientIp, rateLimit } from '../_shared/rateLimit.ts'
import { requireUser } from '../_shared/supabase.ts'

Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST' && req.method !== 'GET') {
    return errorResponse('Method not allowed', 405)
  }

  const auth = await requireUser(req)
  if (!auth.ok) return auth.response

  const ip = clientIp(req)
  if (!rateLimit(`tts:${auth.user.id}:${ip}`, 20)) {
    return errorResponse('Rate limit exceeded', 429)
  }

  try {
    let text = ''
    let voice: string | undefined
    let format: 'mp3' | 'wav' = 'mp3'

    if (req.method === 'GET') {
      const { searchParams } = new URL(req.url)
      text = (searchParams.get('text') ?? '').trim()
      voice = searchParams.get('voice') ?? undefined
      format = searchParams.get('format') === 'wav' ? 'wav' : 'mp3'
    } else {
      const body = await req.json()
      text = String(body.text ?? '').trim()
      voice = typeof body.voice === 'string' ? body.voice : undefined
      format = body.format === 'wav' ? 'wav' : 'mp3'
    }

    if (!text) return errorResponse('Text is required', 400)
    if (text.length > 1200) return errorResponse('Text too long', 413)

    const speech = await generateSpeech({ text, voice, format })
    return new Response(speech.audio, {
      headers: {
        ...corsHeaders,
        'Content-Type': speech.contentType,
        'Cache-Control': 'private, max-age=86400',
      },
    })
  } catch (error) {
    logAIError('TTS request failed', error, { userId: auth.user.id })
    if (isAIError(error)) {
      const mapped = handleAIError(error)
      return errorResponse(mapped.error, mapped.status, { code: mapped.code })
    }
    return errorResponse('Spoken feedback is temporarily unavailable.', 502)
  }
})

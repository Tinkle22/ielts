import { corsHeaders, errorResponse, handleCors } from '../_shared/cors.ts'
import { synthesizeSpeech } from '../_shared/openai.ts'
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
    let voice = 'nova'
    let model = 'tts-1'
    let format: 'mp3' | 'wav' = 'mp3'

    if (req.method === 'GET') {
      const { searchParams } = new URL(req.url)
      text = (searchParams.get('text') ?? '').trim()
      voice = (searchParams.get('voice') ?? 'nova').toLowerCase()
      model = searchParams.get('model') ?? 'tts-1'
      format = (searchParams.get('format') as 'mp3' | 'wav') ?? 'mp3'
    } else {
      const body = await req.json()
      text = String(body.text ?? '').trim()
      voice = String(body.voice ?? 'nova').toLowerCase()
      model = String(body.model ?? 'tts-1')
      format = (body.format as 'mp3' | 'wav') ?? 'mp3'
    }

    if (!text) return errorResponse('Text is required', 400)
    if (text.length > 1200) return errorResponse('Text too long', 413)

    const audio = await synthesizeSpeech({ text, voice, model, format })
    const contentType = format === 'wav' ? 'audio/wav' : 'audio/mpeg'

    return new Response(audio, {
      headers: {
        ...corsHeaders,
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return errorResponse(message, 500)
  }
})

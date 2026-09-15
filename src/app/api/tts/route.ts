import { NextResponse } from 'next/server'
import { getServerSupabase } from '@/lib/adminGuard'
import { generateSpeech, handleAIError, logAIError } from '@/lib/ai'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type TtsRequestBody = {
  text?: string
  voice?: string
  format?: 'mp3' | 'wav'
}

export async function GET(request: Request) {
  return handleTts(request)
}

export async function POST(request: Request) {
  return handleTts(request)
}

async function handleTts(request: Request) {
  const supabase = await getServerSupabase()
  const { data } = await supabase.auth.getUser()

  if (!data.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let text = ''
  let voice: string | undefined
  let format: 'mp3' | 'wav' = 'mp3'

  if (request.method === 'GET') {
    const { searchParams } = new URL(request.url)
    text = (searchParams.get('text') ?? '').trim()
    voice = searchParams.get('voice') ?? undefined
    format = searchParams.get('format') === 'wav' ? 'wav' : 'mp3'
  } else {
    try {
      const body = (await request.json()) as TtsRequestBody
      text = (body.text ?? '').trim()
      voice = body.voice
      format = body.format === 'wav' ? 'wav' : 'mp3'
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
  }

  if (!text) {
    return NextResponse.json({ error: 'Text is required' }, { status: 400 })
  }
  if (text.length > 1200) {
    return NextResponse.json({ error: 'Text too long' }, { status: 413 })
  }

  try {
    const speech = await generateSpeech({ text, voice, format })
    return new NextResponse(Buffer.from(speech.audio), {
      headers: {
        'Content-Type': speech.contentType,
        'Cache-Control': 'private, max-age=86400',
      },
    })
  } catch (error: unknown) {
    logAIError('TTS request failed', error, { userId: data.user.id })
    const mapped = handleAIError(error)
    return NextResponse.json({ error: mapped.error, code: mapped.code }, { status: mapped.status })
  }
}

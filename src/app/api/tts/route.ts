import { NextResponse } from 'next/server'
import { getServerSupabase } from '@/lib/adminGuard'
import { openai } from '@/lib/openai'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type TtsRequestBody = {
  text?: string
  voice?: string
  model?: string
  format?: 'mp3' | 'wav'
}

export async function POST(request: Request) {
  const supabase = await getServerSupabase()
  const { data } = await supabase.auth.getUser()

  if (!data.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: TtsRequestBody
  try {
    body = (await request.json()) as TtsRequestBody
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const text = (body.text ?? '').trim()
  if (!text) {
    return NextResponse.json({ error: 'Text is required' }, { status: 400 })
  }
  if (text.length > 1200) {
    return NextResponse.json({ error: 'Text too long' }, { status: 413 })
  }

  const voice = (body.voice ?? 'nova').toLowerCase()
  const model = body.model ?? 'gpt-4o-mini-tts'
  const format = body.format ?? 'mp3'

  try {
    const speech = await openai.audio.speech.create({
      model,
      voice,
      input: text,
      response_format: format,
    })

    const audioBuffer = Buffer.from(await speech.arrayBuffer())
    const contentType = format === 'wav' ? 'audio/wav' : 'audio/mpeg'

    return new NextResponse(audioBuffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

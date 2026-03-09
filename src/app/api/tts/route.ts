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

export async function GET(request: Request) {
  return handleTts(request);
}

export async function POST(request: Request) {
  return handleTts(request);
}

async function handleTts(request: Request) {
  const supabase = await getServerSupabase()
  const { data } = await supabase.auth.getUser()

  if (!data.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let text = '';
  let voice = 'nova';
  let model = 'tts-1';
  let format: 'mp3' | 'wav' = 'mp3';

  if (request.method === 'GET') {
    const { searchParams } = new URL(request.url);
    text = (searchParams.get('text') ?? '').trim();
    voice = (searchParams.get('voice') ?? 'nova').toLowerCase();
    model = searchParams.get('model') ?? 'tts-1';
    format = (searchParams.get('format') as any) ?? 'mp3';
  } else {
    try {
      const body = await request.json() as TtsRequestBody;
      text = (body.text ?? '').trim();
      voice = (body.voice ?? 'nova').toLowerCase();
      model = body.model ?? 'tts-1';
      format = body.format ?? 'mp3';
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
  }

  if (!text) {
    return NextResponse.json({ error: 'Text is required' }, { status: 400 })
  }
  if (text.length > 1200) {
    return NextResponse.json({ error: 'Text too long' }, { status: 413 })
  }

  try {
    const speech = await openai.audio.speech.create({
      model,
      voice,
      input: text,
      response_format: format,
    })

    const contentType = format === 'wav' ? 'audio/wav' : 'audio/mpeg'

    return new NextResponse(speech.body as any, {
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

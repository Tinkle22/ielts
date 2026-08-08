function openAiKey() {
  const key = Deno.env.get('OPENAI_API_KEY')?.trim()
  if (!key) throw new Error('Missing OPENAI_API_KEY environment variable')
  return key
}

export async function transcribeAudio(blob: Blob, filename = 'recording.webm'): Promise<string> {
  const form = new FormData()
  form.append('file', blob, filename)
  form.append('model', 'whisper-1')

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${openAiKey()}` },
    body: form,
  })

  if (!response.ok) {
    const text = await response.text()
    console.error('Whisper transcription failed:', text)
    throw new Error('Failed to transcribe audio')
  }

  const data = (await response.json()) as { text?: string }
  return data.text ?? ''
}

export async function synthesizeSpeech(opts: {
  text: string
  voice?: string
  model?: string
  format?: 'mp3' | 'wav'
}): Promise<ArrayBuffer> {
  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${openAiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: opts.model ?? 'tts-1',
      voice: opts.voice ?? 'nova',
      input: opts.text,
      response_format: opts.format ?? 'mp3',
    }),
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`TTS failed: ${response.status} ${text}`)
  }

  return await response.arrayBuffer()
}

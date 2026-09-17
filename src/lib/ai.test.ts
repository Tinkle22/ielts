import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AIError, handleAIError } from './ai/errors'
import { DEFAULT_AI_STT_MODEL, DEFAULT_AI_TEXT_MODEL, DEFAULT_AI_TTS_MODEL } from './ai/config'
import {
  clearTtsCache,
  detectAudioFormat,
  generateSpeech,
  generateText,
  parseAiJson,
  transcribeAudio,
} from './ai'

vi.mock('./ai/config', async () => {
  const actual = await vi.importActual<typeof import('./ai/config')>('./ai/config')
  return {
    ...actual,
    getOpenRouterApiKey: () => 'test-openrouter-key',
    getAiTextModel: () => process.env.AI_TEXT_MODEL || actual.DEFAULT_AI_TEXT_MODEL,
    getAiSttModel: () => process.env.AI_STT_MODEL || actual.DEFAULT_AI_STT_MODEL,
    getAiTtsModel: () => process.env.AI_TTS_MODEL || actual.DEFAULT_AI_TTS_MODEL,
    getAiTtsVoice: () => process.env.AI_TTS_VOICE || actual.DEFAULT_AI_TTS_VOICE,
    getOpenRouterHeaders: () => ({
      Authorization: 'Bearer test-openrouter-key',
      'HTTP-Referer': 'https://ieltsprep.digital',
      'X-Title': 'IELTSPrep',
    }),
  }
})

describe('parseAiJson', () => {
  it('parses plain JSON', () => {
    expect(parseAiJson('{"overall_band": 7}')).toEqual({ overall_band: 7 })
  })

  it('parses fenced JSON and extracts the object', () => {
    const raw = '```json\n{"overall_band": 6.5, "strengths": ["clear ideas"]}\n```'
    expect(parseAiJson(raw)).toEqual({ overall_band: 6.5, strengths: ['clear ideas'] })
  })

  it('throws a user-safe AIError on malformed JSON', () => {
    expect(() => parseAiJson('not json at all')).toThrow(AIError)
    try {
      parseAiJson('not json at all')
    } catch (error) {
      expect(error).toBeInstanceOf(AIError)
      expect((error as AIError).code).toBe('MALFORMED_RESPONSE')
      expect((error as AIError).message).not.toMatch(/openai|openrouter/i)
    }
  })
})

describe('handleAIError', () => {
  it('maps AIError to an app-level payload without provider details', () => {
    const mapped = handleAIError(new AIError('RATE_LIMITED'))
    expect(mapped.status).toBe(429)
    expect(mapped.code).toBe('RATE_LIMITED')
    expect(mapped.error).toContain('busy')
    expect(mapped.error.toLowerCase()).not.toContain('openrouter')
  })

  it('does not leak unknown error messages', () => {
    const mapped = handleAIError(new Error('OpenRouter API error: 401 invalid api key sk-or-v1-secret'))
    expect(mapped.error.toLowerCase()).not.toContain('sk-or')
    expect(mapped.error.toLowerCase()).not.toContain('openrouter')
    expect(mapped.code).toBe('UNKNOWN')
  })
})

describe('model config', () => {
  it('defaults text/stt/tts models to OpenRouter slugs', () => {
    expect(DEFAULT_AI_TEXT_MODEL).toBe('openai/gpt-4o-mini')
    expect(DEFAULT_AI_STT_MODEL).toBe('openai/whisper-1')
    expect(DEFAULT_AI_TTS_MODEL).toBe('hexgrad/kokoro-82m')
  })
})

describe('detectAudioFormat', () => {
  it('detects webm recordings used by the speaking UI', () => {
    const blob = new Blob(['abc'], { type: 'audio/webm' })
    expect(detectAudioFormat(blob, 'recording.webm')).toBe('webm')
  })

  it('falls back to extension for unnamed blobs', () => {
    const blob = new Blob(['abc'])
    expect(detectAudioFormat(blob, 'answer.mp3')).toBe('mp3')
  })
})

describe('generateText', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    process.env.OPENROUTER_API_KEY = 'test-openrouter-key'
    process.env.AI_TEXT_MODEL = 'test/custom-text-model'
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    delete process.env.AI_TEXT_MODEL
    vi.restoreAllMocks()
  })

  it('sends chat completions to OpenRouter using AI_TEXT_MODEL', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"ok":true}' } }] }),
      text: async () => '',
      headers: new Headers(),
    })
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const content = await generateText({
      system: 'You are an examiner.',
      user: 'Score this essay.',
      json: true,
      temperature: 0.2,
    })

    expect(content).toBe('{"ok":true}')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect(String(url)).not.toContain('api.openai.com')
    const body = JSON.parse(String((init as RequestInit).body))
    expect(body.model).toBe('test/custom-text-model')
    expect(body.response_format).toEqual({ type: 'json_object' })
    expect(body.messages[0]).toEqual({ role: 'system', content: 'You are an examiner.' })
  })
})

describe('transcribeAudio', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
    delete process.env.AI_STT_MODEL
    vi.restoreAllMocks()
  })

  it('posts audio to OpenRouter transcriptions with AI_STT_MODEL', async () => {
    process.env.AI_STT_MODEL = 'test/custom-stt'
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ text: 'hello from speaking test' }),
      text: async () => '',
      headers: new Headers(),
    })
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const transcript = await transcribeAudio(new Blob(['abc'], { type: 'audio/webm' }), 'recording.webm')
    expect(transcript).toBe('hello from speaking test')
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe('https://openrouter.ai/api/v1/audio/transcriptions')
    expect(String(url)).not.toContain('api.openai.com')
    const form = (init as RequestInit).body as FormData
    expect(form.get('model')).toBe('test/custom-stt')
  })
})

describe('generateSpeech', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
    delete process.env.AI_TTS_MODEL
    clearTtsCache()
    vi.restoreAllMocks()
  })

  it('posts speech requests to OpenRouter with AI_TTS_MODEL and caches repeats', async () => {
    process.env.AI_TTS_MODEL = 'test/custom-tts'
    const audioBytes = new Uint8Array([1, 2, 3, 4]).buffer
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => audioBytes,
      text: async () => '',
      headers: new Headers(),
    })
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const first = await generateSpeech({ text: 'Describe your hometown.', voice: 'bm_george', format: 'mp3' })
    const second = await generateSpeech({ text: 'Describe your hometown.', voice: 'bm_george', format: 'mp3' })

    expect(first.contentType).toBe('audio/mpeg')
    expect(second.audio.byteLength).toBe(4)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe('https://openrouter.ai/api/v1/audio/speech')
    const body = JSON.parse(String((init as RequestInit).body))
    expect(body.model).toBe('test/custom-tts')
    expect(body.voice).toBe('bm_george')
    expect(body.response_format).toBe('mp3')
    expect(body.input).toBe('Describe your hometown.')
  })
})

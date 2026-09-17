import { DEFAULT_STT_TIMEOUT_MS, DEFAULT_TEXT_TIMEOUT_MS, DEFAULT_TTS_TIMEOUT_MS, openRouterFetch } from './client'
import { getAiSttModel, getAiTextModel, getAiTtsModel, getAiTtsVoice } from './config'
import { AIError } from './errors'

export { AIError, handleAIError, isAIError, logAIError, type AIErrorCode } from './errors'
export {
  DEFAULT_AI_STT_MODEL,
  DEFAULT_AI_TEXT_MODEL,
  DEFAULT_AI_TTS_MODEL,
  DEFAULT_AI_TTS_VOICE,
  getAiSttModel,
  getAiTextModel,
  getAiTtsModel,
  getAiTtsVoice,
} from './config'

export type AIRole = 'system' | 'user' | 'assistant'

export type AIMessage = {
  role: AIRole
  content: string
}

export type GenerateTextOptions = {
  system?: string
  user?: string
  messages?: AIMessage[]
  json?: boolean
  temperature?: number
  maxTokens?: number
  timeoutMs?: number
}

type OpenRouterChatResponse = {
  choices?: Array<{ message?: { content?: string | null } | null } | null>
}

const MAX_STT_BYTES = 25 * 1024 * 1024
const TTS_CACHE_LIMIT = 40
const TTS_CACHE_TTL_MS = 24 * 60 * 60 * 1000
const SUPPORTED_AUDIO_FORMATS = new Set(['wav', 'mp3', 'flac', 'm4a', 'ogg', 'webm', 'aac'])

type TtsCacheEntry = {
  audio: ArrayBuffer
  contentType: string
  expiresAt: number
}

const ttsCache = new Map<string, TtsCacheEntry>()

export function parseAiJson(content: string): unknown {
  const trimmed = content.trim()
  if (!trimmed) {
    throw new AIError('MALFORMED_RESPONSE')
  }

  try {
    return JSON.parse(trimmed)
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
    const candidate = fenced?.[1] ?? trimmed
    const firstBrace = candidate.indexOf('{')
    const lastBrace = candidate.lastIndexOf('}')
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(candidate.slice(firstBrace, lastBrace + 1))
      } catch {
        throw new AIError('MALFORMED_RESPONSE')
      }
    }
    throw new AIError('MALFORMED_RESPONSE')
  }
}

function buildMessages(options: GenerateTextOptions): AIMessage[] {
  const messages: AIMessage[] = []
  if (options.system?.trim()) {
    messages.push({ role: 'system', content: options.system })
  }
  if (options.messages?.length) {
    for (const message of options.messages) {
      if (!message?.content?.trim()) continue
      if (message.role !== 'system' && message.role !== 'user' && message.role !== 'assistant') continue
      messages.push({ role: message.role, content: message.content })
    }
  }
  if (options.user?.trim()) {
    messages.push({ role: 'user', content: options.user })
  }
  return messages
}

export async function generateText(options: GenerateTextOptions): Promise<string> {
  const messages = buildMessages(options)
  if (messages.length === 0) {
    throw new AIError('MALFORMED_RESPONSE')
  }

  const response = await openRouterFetch(
    '/chat/completions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: getAiTextModel(),
        messages,
        temperature: options.temperature ?? 0.2,
        ...(typeof options.maxTokens === 'number' ? { max_tokens: options.maxTokens } : {}),
        ...(options.json ? { response_format: { type: 'json_object' } } : {}),
      }),
    },
    { timeoutMs: options.timeoutMs ?? DEFAULT_TEXT_TIMEOUT_MS }
  )

  let payload: OpenRouterChatResponse
  try {
    payload = (await response.json()) as OpenRouterChatResponse
  } catch (error) {
    throw new AIError('MALFORMED_RESPONSE', { cause: error })
  }

  const content = payload.choices?.[0]?.message?.content?.trim()
  if (!content) {
    throw new AIError('MALFORMED_RESPONSE')
  }
  return content
}

export function detectAudioFormat(file: Blob, filename = ''): string {
  const mime = (file.type || '').toLowerCase()
  const name = filename.toLowerCase()

  const fromMime = mime.includes('webm')
    ? 'webm'
    : mime.includes('wav')
      ? 'wav'
      : mime.includes('mpeg') || mime.includes('mp3')
        ? 'mp3'
        : mime.includes('flac')
          ? 'flac'
          : mime.includes('m4a') || mime.includes('mp4')
            ? 'm4a'
            : mime.includes('ogg')
              ? 'ogg'
              : mime.includes('aac')
                ? 'aac'
                : null

  if (fromMime) return fromMime

  const ext = name.split('.').pop() || ''
  if (SUPPORTED_AUDIO_FORMATS.has(ext)) return ext
  return 'webm'
}

const PRESERVED_MEDIA_CODES = new Set([
  'CONFIG_MISSING',
  'INVALID_KEY',
  'RATE_LIMITED',
  'TIMEOUT',
  'INSUFFICIENT_QUOTA',
  'MODEL_UNAVAILABLE',
  'UNSUPPORTED_AUDIO',
  'EMPTY_TRANSCRIPT',
])

function remapMediaError(error: unknown, fallback: 'TRANSCRIPTION_FAILED' | 'TTS_FAILED'): AIError {
  if (error instanceof AIError) {
    if (PRESERVED_MEDIA_CODES.has(error.code) || error.code === fallback) return error
    return new AIError(fallback, { cause: error, providerStatus: error.providerStatus })
  }
  return new AIError(fallback, { cause: error })
}

function sanitizeVoice(voice?: string): string {
  const candidate = (voice || getAiTtsVoice()).trim()
  if (/^[a-zA-Z0-9_.:-]{1,80}$/.test(candidate)) return candidate
  return getAiTtsVoice()
}

async function hashCacheKey(value: string): Promise<string> {
  const data = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function readTtsCache(key: string): TtsCacheEntry | null {
  const entry = ttsCache.get(key)
  if (!entry) return null
  if (entry.expiresAt < Date.now()) {
    ttsCache.delete(key)
    return null
  }
  ttsCache.delete(key)
  ttsCache.set(key, entry)
  return entry
}

function writeTtsCache(key: string, entry: TtsCacheEntry) {
  ttsCache.set(key, entry)
  while (ttsCache.size > TTS_CACHE_LIMIT) {
    const oldest = ttsCache.keys().next().value
    if (!oldest) break
    ttsCache.delete(oldest)
  }
}

export function clearTtsCache() {
  ttsCache.clear()
}

export async function transcribeAudio(audioFile: Blob, filename = 'recording.webm'): Promise<string> {
  if (!audioFile || audioFile.size <= 0) {
    throw new AIError('UNSUPPORTED_AUDIO')
  }
  if (audioFile.size > MAX_STT_BYTES) {
    throw new AIError('UNSUPPORTED_AUDIO')
  }

  const format = detectAudioFormat(audioFile, filename)
  const namedFile =
    audioFile instanceof File && audioFile.name
      ? audioFile
      : new File([audioFile], filename || `recording.${format}`, {
          type: audioFile.type || `audio/${format}`,
        })

  const form = new FormData()
  form.append('file', namedFile, namedFile.name || filename)
  form.append('model', getAiSttModel())
  form.append('response_format', 'json')

  let response: Response
  try {
    response = await openRouterFetch(
      '/audio/transcriptions',
      {
        method: 'POST',
        body: form,
      },
      { timeoutMs: DEFAULT_STT_TIMEOUT_MS }
    )
  } catch (error) {
    throw remapMediaError(error, 'TRANSCRIPTION_FAILED')
  }

  let payload: { text?: string }
  try {
    payload = (await response.json()) as { text?: string }
  } catch (error) {
    throw new AIError('TRANSCRIPTION_FAILED', { cause: error })
  }

  return typeof payload.text === 'string' ? payload.text : ''
}

export async function generateSpeech(options: {
  text: string
  voice?: string
  format?: 'mp3' | 'wav'
}): Promise<{ audio: ArrayBuffer; contentType: string }> {
  const text = options.text.trim()
  if (!text) {
    throw new AIError('TTS_FAILED')
  }

  const voice = sanitizeVoice(options.voice)
  // OpenRouter speech currently accepts mp3 | pcm; serve mp3 for browser playback.
  const format = 'mp3'
  const model = getAiTtsModel()
  const cacheKey = await hashCacheKey(`${model}|${voice}|${format}|${text}`)
  const cached = readTtsCache(cacheKey)
  if (cached) {
    return { audio: cached.audio.slice(0), contentType: cached.contentType }
  }

  let response: Response
  try {
    response = await openRouterFetch(
      '/audio/speech',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          input: text,
          voice,
          response_format: format,
        }),
      },
      { timeoutMs: DEFAULT_TTS_TIMEOUT_MS }
    )
  } catch (error) {
    throw remapMediaError(error, 'TTS_FAILED')
  }

  const audio = await response.arrayBuffer()
  if (!audio.byteLength) {
    throw new AIError('TTS_FAILED')
  }

  const contentType = 'audio/mpeg'
  writeTtsCache(cacheKey, {
    audio,
    contentType,
    expiresAt: Date.now() + TTS_CACHE_TTL_MS,
  })
  return { audio: audio.slice(0), contentType }
}

export type AIErrorCode =
  | 'CONFIG_MISSING'
  | 'INVALID_KEY'
  | 'PROVIDER_UNAVAILABLE'
  | 'MODEL_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'MALFORMED_RESPONSE'
  | 'TRANSCRIPTION_FAILED'
  | 'TTS_FAILED'
  | 'EMPTY_TRANSCRIPT'
  | 'UNSUPPORTED_AUDIO'
  | 'INSUFFICIENT_QUOTA'
  | 'UNKNOWN'

const USER_MESSAGES: Record<AIErrorCode, string> = {
  CONFIG_MISSING: 'AI evaluation is temporarily unavailable. Please try again later.',
  INVALID_KEY: 'AI evaluation is temporarily unavailable. Please try again later.',
  PROVIDER_UNAVAILABLE: 'The AI service is temporarily unavailable. Please try again later.',
  MODEL_UNAVAILABLE: 'The AI model is currently unavailable. Please try again later.',
  RATE_LIMITED: 'The AI service is busy. Please wait a moment and try again.',
  TIMEOUT: 'The AI request timed out. Please try again.',
  MALFORMED_RESPONSE: 'We could not complete the evaluation. Please try again.',
  TRANSCRIPTION_FAILED: 'We could not transcribe your audio. Please record again.',
  TTS_FAILED: 'Spoken feedback is temporarily unavailable.',
  EMPTY_TRANSCRIPT: 'Could not transcribe audio. Please speak clearly.',
  UNSUPPORTED_AUDIO: 'This audio format is not supported. Please record again.',
  INSUFFICIENT_QUOTA: 'AI evaluation is temporarily unavailable. Please try again later.',
  UNKNOWN: 'Something went wrong while contacting the AI service. Please try again.',
}

const STATUS_BY_CODE: Record<AIErrorCode, number> = {
  CONFIG_MISSING: 503,
  INVALID_KEY: 503,
  PROVIDER_UNAVAILABLE: 502,
  MODEL_UNAVAILABLE: 502,
  RATE_LIMITED: 429,
  TIMEOUT: 504,
  MALFORMED_RESPONSE: 502,
  TRANSCRIPTION_FAILED: 502,
  TTS_FAILED: 502,
  EMPTY_TRANSCRIPT: 400,
  UNSUPPORTED_AUDIO: 400,
  INSUFFICIENT_QUOTA: 503,
  UNKNOWN: 502,
}

export class AIError extends Error {
  readonly code: AIErrorCode
  readonly status: number
  readonly userMessage: string
  readonly retryable: boolean
  readonly providerStatus?: number

  constructor(code: AIErrorCode, options?: { cause?: unknown; providerStatus?: number; retryable?: boolean }) {
    super(USER_MESSAGES[code])
    this.name = 'AIError'
    this.code = code
    this.status = STATUS_BY_CODE[code]
    this.userMessage = USER_MESSAGES[code]
    this.providerStatus = options?.providerStatus
    this.retryable =
      options?.retryable ??
      (code === 'RATE_LIMITED' || code === 'TIMEOUT' || code === 'PROVIDER_UNAVAILABLE')
  }
}

export function isAIError(error: unknown): error is AIError {
  return error instanceof AIError
}

export function handleAIError(error: unknown): { status: number; error: string; code: AIErrorCode } {
  if (isAIError(error)) {
    return { status: error.status, error: error.userMessage, code: error.code }
  }
  console.error('Unhandled AI error', { name: error instanceof Error ? error.name : typeof error })
  return { status: STATUS_BY_CODE.UNKNOWN, error: USER_MESSAGES.UNKNOWN, code: 'UNKNOWN' }
}

export function logAIError(context: string, error: unknown, extra: Record<string, unknown> = {}) {
  if (isAIError(error)) {
    console.error(`[AI] ${context}`, {
      code: error.code,
      providerStatus: error.providerStatus,
      retryable: error.retryable,
      ...extra,
    })
    return
  }
  console.error(`[AI] ${context}`, {
    name: error instanceof Error ? error.name : typeof error,
    ...extra,
  })
}

function mapOpenRouterHttpError(status: number, bodyText: string): AIError {
  const lowered = bodyText.toLowerCase()
  const mentionsQuota =
    lowered.includes('insufficient') ||
    lowered.includes('quota') ||
    lowered.includes('credits') ||
    lowered.includes('payment required')

  if (status === 401 || status === 403) return new AIError('INVALID_KEY', { providerStatus: status })
  if (status === 402 || mentionsQuota) return new AIError('INSUFFICIENT_QUOTA', { providerStatus: status })
  if (
    status === 404 ||
    (lowered.includes('model') && (lowered.includes('not found') || lowered.includes('unavailable'))) ||
    (status === 400 && (lowered.includes('voice') || lowered.includes('unsupported model')))
  ) {
    return new AIError('MODEL_UNAVAILABLE', { providerStatus: status })
  }
  if (status === 429) return new AIError('RATE_LIMITED', { providerStatus: status, retryable: true })
  if (status === 408 || status === 504) return new AIError('TIMEOUT', { providerStatus: status, retryable: true })
  if (status === 400 && (lowered.includes('audio') || lowered.includes('format') || lowered.includes('file'))) {
    return new AIError('UNSUPPORTED_AUDIO', { providerStatus: status })
  }
  if (status >= 500) return new AIError('PROVIDER_UNAVAILABLE', { providerStatus: status, retryable: true })
  return new AIError('PROVIDER_UNAVAILABLE', { providerStatus: status })
}

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1'
const DEFAULT_AI_TEXT_MODEL = 'openai/gpt-4o-mini'
const DEFAULT_AI_STT_MODEL = 'openai/whisper-1'
const DEFAULT_AI_TTS_MODEL = 'hexgrad/kokoro-82m'
const DEFAULT_AI_TTS_VOICE = 'bm_george'
const DEFAULT_SITE_URL = 'https://ieltsprep.digital'
const DEFAULT_TEXT_TIMEOUT_MS = 60_000
const DEFAULT_STT_TIMEOUT_MS = 90_000
const DEFAULT_TTS_TIMEOUT_MS = 45_000
const MAX_ATTEMPTS = 3
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504])
const MAX_STT_BYTES = 25 * 1024 * 1024
const TTS_CACHE_LIMIT = 40
const TTS_CACHE_TTL_MS = 24 * 60 * 60 * 1000
const SUPPORTED_AUDIO_FORMATS = new Set(['wav', 'mp3', 'flac', 'm4a', 'ogg', 'webm', 'aac'])

function readEnv(name: string): string | undefined {
  const value = Deno.env.get(name)?.trim()
  return value ? value : undefined
}

export function getAiTextModel(): string {
  return readEnv('AI_TEXT_MODEL') || DEFAULT_AI_TEXT_MODEL
}

export function getAiSttModel(): string {
  return readEnv('AI_STT_MODEL') || DEFAULT_AI_STT_MODEL
}

export function getAiTtsModel(): string {
  return readEnv('AI_TTS_MODEL') || DEFAULT_AI_TTS_MODEL
}

export function getAiTtsVoice(): string {
  return readEnv('AI_TTS_VOICE') || DEFAULT_AI_TTS_VOICE
}

function openRouterHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const key = readEnv('OPENROUTER_API_KEY')
  if (!key) throw new AIError('CONFIG_MISSING')
  return {
    Authorization: `Bearer ${key}`,
    'HTTP-Referer': readEnv('SITE_URL') || DEFAULT_SITE_URL,
    'X-Title': 'IELTSPrep',
    ...extra,
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const retryDelayMs = (attempt: number, retryAfterHeader: string | null) => {
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : NaN
  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return Math.min(retryAfterSeconds * 1000, 8_000)
  }
  return Math.min(400 * 2 ** attempt, 4_000)
}

async function openRouterFetch(
  path: string,
  init: RequestInit,
  options: { timeoutMs?: number; retry?: boolean } = {},
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TEXT_TIMEOUT_MS
  const retry = options.retry ?? true
  const attempts = retry ? MAX_ATTEMPTS : 1
  let lastError: unknown

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(`${OPENROUTER_API_URL}${path}`, {
        ...init,
        headers: {
          ...openRouterHeaders(),
          ...(init.headers as Record<string, string> | undefined),
        },
        signal: controller.signal,
      })
      if (response.ok) return response
      const bodyText = await response.text().catch(() => '')
      const mapped = mapOpenRouterHttpError(response.status, bodyText)
      if (retry && RETRYABLE_STATUSES.has(response.status) && attempt < attempts - 1) {
        await sleep(retryDelayMs(attempt, response.headers.get('Retry-After')))
        continue
      }
      throw mapped
    } catch (error) {
      lastError = error
      if (error instanceof AIError) {
        if (error.retryable && attempt < attempts - 1) {
          await sleep(retryDelayMs(attempt, null))
          continue
        }
        throw error
      }
      if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
        const timeoutError = new AIError('TIMEOUT', { retryable: true })
        if (attempt < attempts - 1) {
          await sleep(retryDelayMs(attempt, null))
          continue
        }
        throw timeoutError
      }
      const unavailable = new AIError('PROVIDER_UNAVAILABLE', { retryable: true })
      if (attempt < attempts - 1) {
        await sleep(retryDelayMs(attempt, null))
        continue
      }
      throw unavailable
    } finally {
      clearTimeout(timeout)
    }
  }

  throw lastError instanceof AIError ? lastError : new AIError('PROVIDER_UNAVAILABLE')
}

export type AIMessage = { role: 'system' | 'user' | 'assistant'; content: string }

type GenerateTextOptions = {
  system?: string
  user?: string
  messages?: AIMessage[]
  json?: boolean
  temperature?: number
  maxTokens?: number
  timeoutMs?: number
}

export function parseAiJson(content: string): unknown {
  const trimmed = content.trim()
  if (!trimmed) throw new AIError('MALFORMED_RESPONSE')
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

export async function generateText(options: GenerateTextOptions): Promise<string> {
  const messages: AIMessage[] = []
  if (options.system?.trim()) messages.push({ role: 'system', content: options.system })
  if (options.messages?.length) {
    for (const message of options.messages) {
      if (!message?.content?.trim()) continue
      messages.push(message)
    }
  }
  if (options.user?.trim()) messages.push({ role: 'user', content: options.user })
  if (messages.length === 0) throw new AIError('MALFORMED_RESPONSE')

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
    { timeoutMs: options.timeoutMs ?? DEFAULT_TEXT_TIMEOUT_MS },
  )

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } | null } | null>
  }
  const content = payload.choices?.[0]?.message?.content?.trim()
  if (!content) throw new AIError('MALFORMED_RESPONSE')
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
    return new AIError(fallback, { providerStatus: error.providerStatus })
  }
  return new AIError(fallback)
}

export async function transcribeAudio(blob: Blob, filename = 'recording.webm'): Promise<string> {
  if (!blob || blob.size <= 0) throw new AIError('UNSUPPORTED_AUDIO')
  if (blob.size > MAX_STT_BYTES) throw new AIError('UNSUPPORTED_AUDIO')

  const format = detectAudioFormat(blob, filename)
  const namedFile = blob instanceof File && blob.name
    ? blob
    : new File([blob], filename || `recording.${format}`, { type: blob.type || `audio/${format}` })

  const form = new FormData()
  form.append('file', namedFile, namedFile.name || filename)
  form.append('model', getAiSttModel())
  form.append('response_format', 'json')

  let response: Response
  try {
    response = await openRouterFetch(
      '/audio/transcriptions',
      { method: 'POST', body: form },
      { timeoutMs: DEFAULT_STT_TIMEOUT_MS },
    )
  } catch (error) {
    throw remapMediaError(error, 'TRANSCRIPTION_FAILED')
  }

  const payload = (await response.json().catch(() => ({}))) as { text?: string }
  return typeof payload.text === 'string' ? payload.text : ''
}

type TtsCacheEntry = { audio: ArrayBuffer; contentType: string; expiresAt: number }
const ttsCache = new Map<string, TtsCacheEntry>()

function sanitizeVoice(voice?: string): string {
  const candidate = (voice || getAiTtsVoice()).trim()
  if (/^[a-zA-Z0-9_.:-]{1,80}$/.test(candidate)) return candidate
  return getAiTtsVoice()
}

async function hashCacheKey(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function generateSpeech(opts: {
  text: string
  voice?: string
  format?: 'mp3' | 'wav'
}): Promise<{ audio: ArrayBuffer; contentType: string }> {
  const text = opts.text.trim()
  if (!text) throw new AIError('TTS_FAILED')

  const voice = sanitizeVoice(opts.voice)
  // OpenRouter speech currently accepts mp3 | pcm; serve mp3 for browser playback.
  const format = 'mp3'
  const model = getAiTtsModel()
  const cacheKey = await hashCacheKey(`${model}|${voice}|${format}|${text}`)
  const cached = ttsCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    ttsCache.delete(cacheKey)
    ttsCache.set(cacheKey, cached)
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
      { timeoutMs: DEFAULT_TTS_TIMEOUT_MS },
    )
  } catch (error) {
    throw remapMediaError(error, 'TTS_FAILED')
  }

  const audio = await response.arrayBuffer()
  if (!audio.byteLength) throw new AIError('TTS_FAILED')
  const contentType = 'audio/mpeg'
  ttsCache.set(cacheKey, { audio, contentType, expiresAt: Date.now() + TTS_CACHE_TTL_MS })
  while (ttsCache.size > TTS_CACHE_LIMIT) {
    const oldest = ttsCache.keys().next().value
    if (!oldest) break
    ttsCache.delete(oldest)
  }
  return { audio: audio.slice(0), contentType }
}

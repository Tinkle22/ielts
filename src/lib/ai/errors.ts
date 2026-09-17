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
    const userMessage = USER_MESSAGES[code]
    super(userMessage, options?.cause ? { cause: options.cause } : undefined)
    this.name = 'AIError'
    this.code = code
    this.status = STATUS_BY_CODE[code]
    this.userMessage = userMessage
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

  const name = error instanceof Error ? error.name : 'unknown'
  console.error('Unhandled AI error', { name, code: 'UNKNOWN' })
  return {
    status: STATUS_BY_CODE.UNKNOWN,
    error: USER_MESSAGES.UNKNOWN,
    code: 'UNKNOWN',
  }
}

export function mapOpenRouterHttpError(status: number, bodyText: string): AIError {
  const lowered = bodyText.toLowerCase()
  const mentionsQuota =
    lowered.includes('insufficient') ||
    lowered.includes('quota') ||
    lowered.includes('credits') ||
    lowered.includes('payment required')

  if (status === 401 || status === 403) {
    return new AIError('INVALID_KEY', { providerStatus: status })
  }
  if (status === 402 || mentionsQuota) {
    return new AIError('INSUFFICIENT_QUOTA', { providerStatus: status })
  }
  if (
    status === 404 ||
    (lowered.includes('model') && (lowered.includes('not found') || lowered.includes('unavailable'))) ||
    (status === 400 && (lowered.includes('voice') || lowered.includes('unsupported model')))
  ) {
    return new AIError('MODEL_UNAVAILABLE', { providerStatus: status })
  }
  if (status === 429) {
    return new AIError('RATE_LIMITED', { providerStatus: status, retryable: true })
  }
  if (status === 408 || status === 504) {
    return new AIError('TIMEOUT', { providerStatus: status, retryable: true })
  }
  if (status === 400 && (lowered.includes('audio') || lowered.includes('format') || lowered.includes('file'))) {
    return new AIError('UNSUPPORTED_AUDIO', { providerStatus: status })
  }
  if (status >= 500) {
    return new AIError('PROVIDER_UNAVAILABLE', { providerStatus: status, retryable: true })
  }
  return new AIError('PROVIDER_UNAVAILABLE', { providerStatus: status })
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

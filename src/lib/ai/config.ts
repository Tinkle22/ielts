import { AIError } from './errors'

export const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1'

export const DEFAULT_AI_TEXT_MODEL = 'openai/gpt-4o-mini'
export const DEFAULT_AI_STT_MODEL = 'openai/whisper-1'
// OpenAI TTS slugs are often unavailable on OpenRouter; Kokoro is a stable speech model there.
export const DEFAULT_AI_TTS_MODEL = 'hexgrad/kokoro-82m'
export const DEFAULT_AI_TTS_VOICE = 'bm_george'

const DEFAULT_SITE_URL = 'https://ieltsprep.digital'
const DEFAULT_APP_TITLE = 'IELTSPrep'

function readEnv(name: string): string | undefined {
  const value = process.env[name]?.trim()
  return value ? value : undefined
}

export function getOpenRouterApiKey(): string {
  const key = readEnv('OPENROUTER_API_KEY')
  if (!key) {
    throw new AIError('CONFIG_MISSING')
  }
  return key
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

export function getOpenRouterHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const referer = readEnv('NEXT_PUBLIC_SITE_URL') || readEnv('SITE_URL') || DEFAULT_SITE_URL
  return {
    Authorization: `Bearer ${getOpenRouterApiKey()}`,
    'HTTP-Referer': referer,
    'X-Title': DEFAULT_APP_TITLE,
    ...extra,
  }
}

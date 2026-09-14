import { OPENROUTER_API_URL, getOpenRouterHeaders } from './config'
import { AIError, mapOpenRouterHttpError } from './errors'

export const DEFAULT_TEXT_TIMEOUT_MS = 60_000
export const DEFAULT_STT_TIMEOUT_MS = 90_000
export const DEFAULT_TTS_TIMEOUT_MS = 45_000
const MAX_ATTEMPTS = 3
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504])

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const retryDelayMs = (attempt: number, retryAfterHeader: string | null) => {
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : NaN
  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return Math.min(retryAfterSeconds * 1000, 8_000)
  }
  return Math.min(400 * 2 ** attempt, 4_000)
}

export async function openRouterFetch(
  path: string,
  init: RequestInit,
  options: { timeoutMs?: number; retry?: boolean } = {}
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TEXT_TIMEOUT_MS
  const retry = options.retry ?? true
  const attempts = retry ? MAX_ATTEMPTS : 1
  let lastError: unknown

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const headers = {
        ...getOpenRouterHeaders(),
        ...(init.headers as Record<string, string> | undefined),
      }
      const response = await fetch(`${OPENROUTER_API_URL}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      })

      if (response.ok) return response

      const bodyText = await response.text().catch(() => '')
      const mapped = mapOpenRouterHttpError(response.status, bodyText)
      const canRetry = retry && RETRYABLE_STATUSES.has(response.status) && attempt < attempts - 1
      if (canRetry) {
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
        const timeoutError = new AIError('TIMEOUT', { cause: error, retryable: true })
        if (attempt < attempts - 1) {
          await sleep(retryDelayMs(attempt, null))
          continue
        }
        throw timeoutError
      }
      const unavailable = new AIError('PROVIDER_UNAVAILABLE', { cause: error, retryable: true })
      if (attempt < attempts - 1) {
        await sleep(retryDelayMs(attempt, null))
        continue
      }
      throw unavailable
    } finally {
      clearTimeout(timeout)
    }
  }

  throw lastError instanceof AIError ? lastError : new AIError('PROVIDER_UNAVAILABLE', { cause: lastError })
}

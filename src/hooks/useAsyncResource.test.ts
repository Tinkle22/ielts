import { describe, expect, it } from 'vitest'
import {
  asyncResourceReducer,
  createInitialAsyncResourceState,
  normalizeAsyncError,
  timeoutErrorMessage,
} from './useAsyncResource'

describe('useAsyncResource reducer', () => {
  it('transitions loading to success', () => {
    const initial = createInitialAsyncResourceState<number>()
    const loading = asyncResourceReducer(initial, {
      type: 'start',
      requestId: 1,
      preserveData: false,
    })

    expect(loading.status).toBe('loading')
    expect(loading.error).toBeNull()

    const success = asyncResourceReducer(loading, {
      type: 'success',
      requestId: 1,
      data: 42,
    })

    expect(success.status).toBe('success')
    expect(success.data).toBe(42)
    expect(success.error).toBeNull()
  })

  it('transitions loading to error', () => {
    const initial = createInitialAsyncResourceState<number>()
    const loading = asyncResourceReducer(initial, {
      type: 'start',
      requestId: 2,
      preserveData: false,
    })

    const errored = asyncResourceReducer(loading, {
      type: 'error',
      requestId: 2,
      error: 'network failed',
    })

    expect(errored.status).toBe('error')
    expect(errored.error).toBe('network failed')
  })

  it('ignores stale completion from older request', () => {
    const initial = createInitialAsyncResourceState<string>('old-data')
    const requestOne = asyncResourceReducer(initial, {
      type: 'start',
      requestId: 1,
      preserveData: true,
    })

    const requestTwo = asyncResourceReducer(requestOne, {
      type: 'start',
      requestId: 2,
      preserveData: true,
    })

    const staleSuccess = asyncResourceReducer(requestTwo, {
      type: 'success',
      requestId: 1,
      data: 'stale',
    })

    expect(staleSuccess.status).toBe('loading')
    expect(staleSuccess.requestId).toBe(2)
    expect(staleSuccess.data).toBe('old-data')
  })

  it('preserves previous data when preserveData is true', () => {
    const initial = createInitialAsyncResourceState<number>(5)
    const loading = asyncResourceReducer(initial, {
      type: 'start',
      requestId: 3,
      preserveData: true,
    })

    expect(loading.data).toBe(5)
    expect(loading.status).toBe('loading')
  })
})

describe('async error helpers', () => {
  it('builds timeout message', () => {
    expect(timeoutErrorMessage(12000)).toBe('Request timed out after 12000ms.')
  })

  it('normalizes unknown errors', () => {
    expect(normalizeAsyncError(new Error('bad request'))).toBe('bad request')
    expect(normalizeAsyncError({})).toBe('Failed to load data. Please try again.')
  })
})

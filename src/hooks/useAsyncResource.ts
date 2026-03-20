import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error'

export interface AsyncResourceState<T> {
  status: AsyncStatus
  data: T | undefined
  error: string | null
  requestId: number
  startedAt: number | null
  finishedAt: number | null
}

export type AsyncResourceAction<T> =
  | { type: 'start'; requestId: number; preserveData: boolean }
  | { type: 'success'; requestId: number; data: T }
  | { type: 'error'; requestId: number; error: string }

export function createInitialAsyncResourceState<T>(initialData?: T): AsyncResourceState<T> {
  return {
    status: 'idle',
    data: initialData,
    error: null,
    requestId: 0,
    startedAt: null,
    finishedAt: null,
  }
}

export function asyncResourceReducer<T>(
  state: AsyncResourceState<T>,
  action: AsyncResourceAction<T>
): AsyncResourceState<T> {
  switch (action.type) {
    case 'start':
      return {
        ...state,
        status: 'loading',
        error: null,
        requestId: action.requestId,
        startedAt: Date.now(),
        finishedAt: null,
        data: action.preserveData ? state.data : undefined,
      }
    case 'success':
      if (action.requestId !== state.requestId) return state
      return {
        ...state,
        status: 'success',
        data: action.data,
        error: null,
        finishedAt: Date.now(),
      }
    case 'error':
      if (action.requestId !== state.requestId) return state
      return {
        ...state,
        status: 'error',
        error: action.error,
        finishedAt: Date.now(),
      }
    default:
      return state
  }
}

export function timeoutErrorMessage(timeoutMs: number) {
  return `Request timed out after ${timeoutMs}ms.`
}

export function normalizeAsyncError(error: unknown) {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  return 'Failed to load data. Please try again.'
}

export interface UseAsyncResourceOptions<T> {
  enabled?: boolean
  watch?: ReadonlyArray<unknown>
  timeoutMs?: number
  keepPreviousData?: boolean
  initialData?: T
  pageKey?: string
}

export interface UseAsyncResourceResult<T> {
  status: AsyncStatus
  data: T | undefined
  error: string | null
  isLoading: boolean
  retry: () => Promise<void>
  reload: () => Promise<void>
}

export function useAsyncResource<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  options: UseAsyncResourceOptions<T> = {}
): UseAsyncResourceResult<T> {
  const {
    enabled = true,
    watch = [],
    timeoutMs = 12000,
    keepPreviousData = true,
    initialData,
    pageKey = 'resource',
  } = options

  const [state, setState] = useState<AsyncResourceState<T>>(() =>
    createInitialAsyncResourceState(initialData)
  )

  const activeControllerRef = useRef<AbortController | null>(null)
  const requestCounterRef = useRef(0)
  const isMountedRef = useRef(true)
  const fetcherRef = useRef(fetcher)

  useEffect(() => {
    fetcherRef.current = fetcher
  }, [fetcher])

  const dispatch = useCallback((action: AsyncResourceAction<T>) => {
    if (!isMountedRef.current) return
    setState((previous) => asyncResourceReducer(previous, action))
  }, [])

  const execute = useCallback(async () => {
    requestCounterRef.current += 1
    const requestId = requestCounterRef.current

    if (activeControllerRef.current) {
      activeControllerRef.current.abort('replaced')
    }

    const controller = new AbortController()
    activeControllerRef.current = controller

    dispatch({ type: 'start', requestId, preserveData: keepPreviousData })

    if (process.env.NODE_ENV !== 'production') {
      console.debug(`[async:${pageKey}] start`, { requestId })
    }

    const timeoutHandle = globalThis.setTimeout(() => {
      controller.abort('timeout')
    }, timeoutMs)

    try {
      const result = await fetcherRef.current(controller.signal)
      dispatch({ type: 'success', requestId, data: result })

      if (process.env.NODE_ENV !== 'production') {
        console.debug(`[async:${pageKey}] success`, { requestId })
      }
    } catch (error) {
      const reason = controller.signal.reason
      const timedOut = reason === 'timeout'
      const abortedAsReplaced = reason === 'replaced'

      if (abortedAsReplaced && requestId !== requestCounterRef.current) {
        return
      }

      const message = timedOut ? timeoutErrorMessage(timeoutMs) : normalizeAsyncError(error)
      dispatch({ type: 'error', requestId, error: message })

      if (process.env.NODE_ENV !== 'production') {
        console.debug(`[async:${pageKey}] error`, {
          requestId,
          timedOut,
          message,
        })
      }
    } finally {
      globalThis.clearTimeout(timeoutHandle)
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null
      }
    }
  }, [dispatch, keepPreviousData, pageKey, timeoutMs])

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      if (activeControllerRef.current) {
        activeControllerRef.current.abort('unmount')
      }
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    void execute()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, execute, ...watch])

  const controls = useMemo(
    () => ({
      retry: execute,
      reload: execute,
    }),
    [execute]
  )

  return {
    status: state.status,
    data: state.data,
    error: state.error,
    isLoading: state.status === 'loading',
    retry: controls.retry,
    reload: controls.reload,
  }
}

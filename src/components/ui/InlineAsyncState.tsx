import React from 'react'
import { Loader2, AlertCircle, RefreshCcw } from 'lucide-react'

interface InlineAsyncStateProps {
  title?: string
  message?: string | null
  isLoading?: boolean
  onRetry?: () => void | Promise<void>
}

export function InlineAsyncState({
  title = 'Unable to load content',
  message,
  isLoading = false,
  onRetry,
}: InlineAsyncStateProps) {
  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-6 text-center text-slate-600 shadow-sm">
        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-slate-400" />
        <p className="text-sm">Loading...</p>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-amber-800 shadow-sm">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="flex-1">
          <p className="font-semibold">{title}</p>
          {message ? <p className="mt-1 text-sm leading-relaxed">{message}</p> : null}
          {onRetry ? (
            <button
              type="button"
              onClick={() => {
                void onRetry()
              }}
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-100"
            >
              <RefreshCcw className="h-4 w-4" />
              Retry
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

"use client"

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

type LoaderScope = 'all' | 'dashboard' | 'non-dashboard'

export function TopBarLoader({ scope = 'all' }: { scope?: LoaderScope }) {
  const pathname = usePathname()
  const [pendingUrl, setPendingUrl] = useState<string | null>(null)
  const resetTimer = useRef<number | null>(null)

  const currentUrl = useMemo(() => pathname, [pathname])

  const shouldRender =
    scope === 'all' ||
    (scope === 'dashboard' ? pathname.startsWith('/dashboard') : !pathname.startsWith('/dashboard'))

  const isLoading = pendingUrl !== null && pendingUrl !== currentUrl

  useEffect(() => {
    const queueReset = () => {
      if (resetTimer.current) window.clearTimeout(resetTimer.current)
      resetTimer.current = window.setTimeout(() => setPendingUrl(null), 1800)
    }

    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return
      const target = event.target as HTMLElement | null
      const anchor = target?.closest('a')
      if (!anchor) return

      const href = anchor.getAttribute('href')
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return

      const nextUrl = new URL(href, window.location.href)
      if (nextUrl.origin !== window.location.origin) return

      const nextPath = nextUrl.pathname
      if (nextPath === pathname) return

      setPendingUrl(nextPath)
      queueReset()
    }

    const handlePopState = () => {
      setPendingUrl(window.location.pathname)
      queueReset()
    }

    document.addEventListener('click', handleClick)
    window.addEventListener('popstate', handlePopState)

    return () => {
      document.removeEventListener('click', handleClick)
      window.removeEventListener('popstate', handlePopState)
      if (resetTimer.current) window.clearTimeout(resetTimer.current)
    }
  }, [pathname])

  if (!shouldRender) return null

  return (
    <div className="pointer-events-none fixed left-0 right-0 top-0 z-60">
      <div className="h-[3px] w-full overflow-hidden bg-transparent">
        <div
          className={`relative h-full w-full transition-opacity duration-250 ${isLoading ? 'opacity-100' : 'opacity-0'}`}
        >
          <div className="absolute inset-0 bg-linear-to-r from-blue-500 via-indigo-500 to-cyan-500 opacity-90" />
          <div className={`h-full w-1/4 bg-white/70 blur-[1px] ${isLoading ? 'animate-progress-indeterminate' : ''}`} />
        </div>
      </div>
    </div>
  )
}

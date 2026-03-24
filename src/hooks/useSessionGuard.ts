'use client'

/**
 * useSessionGuard
 *
 * Registers a new session token on mount (after login) and sends periodic
 * heartbeats to the server. If the server responds with 409, it means another
 * login has taken over this account — we force a sign-out and redirect to the
 * login page with a clear message.
 *
 * Usage: mount this once inside a layout that wraps all protected pages.
 */

import { useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'

const HEARTBEAT_INTERVAL_MS = 60_000   // 60 seconds
const REGISTER_DEBOUNCE_MS  = 1_500    // avoid double-firing on StrictMode remount

export function useSessionGuard() {
  const { user, signOut } = useAuth()
  const router = useRouter()
  const registeredRef = useRef(false)
  const intervalRef   = useRef<ReturnType<typeof setInterval> | null>(null)
  const evictedRef    = useRef(false)

  // ── Force eviction ─────────────────────────────────────────────────────────
  const handleEviction = useCallback(async (reason: string) => {
    if (evictedRef.current) return
    evictedRef.current = true

    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }

    console.warn('[SessionGuard] Session evicted, reason:', reason)

    try {
      await signOut()
    } catch {
      // best-effort; redirect anyway
    }

    router.replace(`/login?evicted=1&reason=${encodeURIComponent(reason)}`)
  }, [signOut, router])

  // ── Heartbeat ──────────────────────────────────────────────────────────────
  const sendHeartbeat = useCallback(async () => {
    if (!user || evictedRef.current) return

    try {
      const res = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'heartbeat' }),
        credentials: 'include',
      })

      if (res.status === 409) {
        const data = await res.json().catch(() => ({}))
        await handleEviction(data.reason ?? 'new_login')
      } else if (res.status === 401) {
        // Cookie is gone — treat as a silent expiry, not an eviction
        // (don't forcibly sign out; the Supabase middleware will handle it)
        console.warn('[SessionGuard] Heartbeat returned 401 — session cookie missing')
      }
    } catch (err) {
      // Network error: don't sign the user out — be lenient on transient failures
      console.warn('[SessionGuard] Heartbeat network error:', err)
    }
  }, [user, handleEviction])

  // ── Register on login ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!user) {
      registeredRef.current = false
      evictedRef.current    = false
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      return
    }

    if (registeredRef.current) return
    registeredRef.current = true

    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'register' }),
          credentials: 'include',
        })

        if (!res.ok) {
          console.error('[SessionGuard] Failed to register session:', await res.text())
          // non-fatal; the heartbeat will catch stale states
        }
      } catch (err) {
        console.error('[SessionGuard] Register network error:', err)
      }

      // Start heartbeat loop after registration
      intervalRef.current = setInterval(() => {
        void sendHeartbeat()
      }, HEARTBEAT_INTERVAL_MS)

      // Send an immediate heartbeat to prime the loop
      void sendHeartbeat()
    }, REGISTER_DEBOUNCE_MS)

    return () => {
      clearTimeout(timer)
    }
  }, [user, sendHeartbeat])

  // ── Cleanup on unmount ─────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [])
}

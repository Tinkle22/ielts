'use client'

/**
 * SessionGuardProvider
 *
 * Drop this inside <AuthProvider> in the root layout.
 * It mounts the useSessionGuard hook — registering a session token on login
 * and sending heartbeats every 60s to detect concurrent logins.
 */

import { useSessionGuard } from '@/hooks/useSessionGuard'

export function SessionGuardProvider({ children }: { children: React.ReactNode }) {
  useSessionGuard()
  return <>{children}</>
}

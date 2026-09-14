"use client"

import React, { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { CtaButton } from '@/components/ui/CtaButton'
import { AuthShell } from '@/components/layout/AuthShell'
import { GoogleIcon } from '@/components/ui/GoogleIcon'
import { Alert } from '@/components/ui/Alert'

export default function RegisterPage() {
  const { signInWithGoogle, supabase } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const router = useRouter()

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccessMessage(null)

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })

      if (signUpError) throw signUpError

      if (data.user && data.user.identities && data.user.identities.length === 0) {
        setError('This email is already registered. Please sign in instead.')
      } else if (data.session) {
        router.push('/onboarding')
      } else {
        setSuccessMessage('Check your email for the confirmation link to complete your registration.')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create account.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    try {
      setLoading(true)
      await signInWithGoogle()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-up failed.')
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="Start your band improvement journey today.">
      <div className="space-y-4">
        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleIcon />}
          Sign up with Google
        </button>

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-2 font-medium uppercase tracking-[0.12em] text-slate-400">or email</span>
          </div>
        </div>

        <form onSubmit={handleEmailRegister} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="field-input"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            minLength={6}
            className="field-input"
          />

          {error ? <Alert tone="danger">{error}</Alert> : null}
          {successMessage ? <Alert tone="success">{successMessage}</Alert> : null}

          <CtaButton fullWidth disabled={loading} className="h-12" showArrow>
            {loading ? 'Creating account…' : 'Create account'}
          </CtaButton>
        </form>

        <p className="pt-2 text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
        <p className="text-center text-xs font-medium text-slate-400">No credit card required · Secure login</p>
      </div>
    </AuthShell>
  )
}

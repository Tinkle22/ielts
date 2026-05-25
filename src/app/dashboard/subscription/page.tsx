/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle,
  CreditCard,
  Loader2,
  PenTool,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { createClient } from '@/lib/supabaseClient'
import { PLAN_LIMITS, SubscriptionPlan } from '@/lib/subscriptionLimits'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'
import { Button } from '@/components/ui/Button'

type UsageStats = {
  speaking: { daily: number; weekly: number }
  writing: { daily: number; weekly: number }
}

type SubscriptionData = {
  subscription: any
  usage: UsageStats
}

const EMPTY_USAGE: UsageStats = {
  speaking: { daily: 0, weekly: 0 },
  writing: { daily: 0, weekly: 0 },
}

function usageWidth(used: number, max: number) {
  if (max <= 0) return 0
  return Math.min((used / max) * 100, 100)
}

function CancelDialog({
  endDate,
  onConfirm,
  onClose,
  loading,
}: {
  endDate: string
  onConfirm: () => void
  onClose: () => void
  loading: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-sm">
      <div className="surface-card w-full max-w-md rounded-3xl p-6">
        <div className="mb-4 flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
          </span>

          <div>
            <h3 className="text-lg font-semibold tracking-tight text-slate-900">Cancel subscription?</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Your plan remains active until <span className="font-semibold text-slate-800">{endDate}</span>. After that,
              your account moves to the free plan and no new charge is made.
            </p>
          </div>
        </div>

        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-800">
          You keep full access to your current plan features until your period end date.
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="small" className="h-10 whitespace-nowrap" onClick={onClose} disabled={loading}>
            Keep Plan
          </Button>
          <Button
            size="small"
            className="h-10 whitespace-nowrap bg-red-600 from-red-600 to-red-600 hover:bg-red-700 hover:from-red-700 hover:to-red-700"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
            {loading ? 'Cancelling...' : 'Cancel Subscription'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function UsageCard({
  title,
  icon: Icon,
  usage,
  limits,
  barColor,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  usage: { daily: number; weekly: number }
  limits: { daily: number; weekly: number }
  barColor: string
}) {
  const rows = [
    { label: 'Daily Limit', used: usage.daily, max: limits.daily },
    { label: 'Weekly Limit', used: usage.weekly, max: limits.weekly },
  ]

  return (
    <article className="surface-card rounded-3xl p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
          <Icon className="h-4 w-4" />
        </span>
        <h3 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h3>
      </div>

      <div className="space-y-4">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="text-slate-600">{row.label}</span>
              <span className="font-semibold text-slate-900">
                {row.used} / {row.max}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${row.used >= row.max ? 'bg-rose-500' : barColor}`}
                style={{ width: `${usageWidth(row.used, row.max)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </article>
  )
}

function SubscriptionContent() {
  const { user, loading: authLoading } = useAuth()
  const searchParams = useSearchParams()
  const router = useRouter()

  const [verifying, setVerifying] = useState(false)
  const [verifyMessage, setVerifyMessage] = useState<{
    type: 'success' | 'error' | 'warning'
    text: string
  } | null>(null)
  const [pendingReference, setPendingReference] = useState<string | null>(null)
  const verifyInFlightRef = useRef(false)

  const [showCancelDialog, setShowCancelDialog] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  const { data, isLoading, error, retry, reload } = useAsyncResource<SubscriptionData>(
    async (signal) => {
      if (!user) {
        return { subscription: null, usage: EMPTY_USAGE }
      }

      const supabase = createClient()

      const { data: sub, error: subError } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .gt('end_date', new Date().toISOString())
        .order('end_date', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (subError) throw new Error(subError.message || 'Failed to load subscription')
      if (signal.aborted) throw new Error('Request cancelled.')

      const now = new Date()
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()

      const startOfWeekDate = new Date(now)
      const day = startOfWeekDate.getDay()
      const diff = startOfWeekDate.getDate() - day + (day === 0 ? -6 : 1)
      startOfWeekDate.setDate(diff)
      const startOfWeek = startOfWeekDate.toISOString()

      const [speakingDailyResult, speakingWeeklyResult, writingDailyResult, writingWeeklyResult] =
        await Promise.all([
          supabase
            .from('speaking_submissions')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id)
            .gte('created_at', startOfDay),
          supabase
            .from('speaking_submissions')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id)
            .gte('created_at', startOfWeek),
          supabase
            .from('writing_submissions')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id)
            .gte('created_at', startOfDay),
          supabase
            .from('writing_submissions')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id)
            .gte('created_at', startOfWeek),
        ])

      const errors = [
        speakingDailyResult.error,
        speakingWeeklyResult.error,
        writingDailyResult.error,
        writingWeeklyResult.error,
      ].filter(Boolean)

      if (errors.length > 0) throw new Error(errors[0]?.message || 'Failed to load usage')
      if (signal.aborted) throw new Error('Request cancelled.')

      return {
        subscription: sub,
        usage: {
          speaking: {
            daily: speakingDailyResult.count || 0,
            weekly: speakingWeeklyResult.count || 0,
          },
          writing: {
            daily: writingDailyResult.count || 0,
            weekly: writingWeeklyResult.count || 0,
          },
        },
      }
    },
    { enabled: Boolean(user), watch: [user?.id], pageKey: 'dashboard-subscription', timeoutMs: 12000 }
  )

  const verifyPayment = useCallback(
    async (referenceId: string) => {
      if (verifyInFlightRef.current) return
      verifyInFlightRef.current = true
      setVerifying(true)

      try {
        const response = await fetch('/api/billing/lenco', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'verify', referenceId }),
        })

        const payload = await response.json()
        const verification = payload?.data as
          | {
              status?: string
              normalizedStatus?: string
              subscriptionActivated?: boolean
              pending?: boolean
              explanation?: string
              referenceId?: string
            }
          | undefined

        if (!response.ok) {
          setPendingReference(null)
          setVerifyMessage({ type: 'error', text: payload.error || 'Payment verification failed.' })
        } else if (verification?.subscriptionActivated) {
          setPendingReference(null)
          setVerifyMessage({ type: 'success', text: 'Payment confirmed. Your subscription is now active.' })
          await reload()
        } else if (verification?.pending) {
          const nextReference = verification.referenceId || referenceId
          const providerStatus = verification?.status || verification?.normalizedStatus || 'pending'
          setPendingReference(nextReference)
          setVerifyMessage({
            type: 'warning',
            text: verification.explanation || `Payment is still pending with Lipila (status: ${providerStatus}).`,
          })
        } else {
          setPendingReference(null)
          const providerStatus = verification?.status || verification?.normalizedStatus || 'unknown'
          setVerifyMessage({
            type: 'error',
            text: verification?.explanation || `Payment is not confirmed by provider (status: ${providerStatus}).`,
          })
        }
      } catch (verificationError) {
        console.error('Verification failed', verificationError)
        setPendingReference(null)
        setVerifyMessage({ type: 'error', text: 'An error occurred while verifying payment.' })
      } finally {
        verifyInFlightRef.current = false
        setVerifying(false)
        router.replace('/dashboard/subscription')
      }
    },
    [reload, router]
  )

  const paymentReference =
    searchParams.get('referenceId') ||
    searchParams.get('lipilaReference') ||
    searchParams.get('TransToken') ||
    searchParams.get('TransactionToken')

  useEffect(() => {
    if (!user || !paymentReference) return
    void verifyPayment(paymentReference)
  }, [paymentReference, user, verifyPayment])

  const handleCancelConfirm = async () => {
    setCancelling(true)

    try {
      const response = await fetch('/api/billing/lenco', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      })

      const payload = await response.json()

      if (!response.ok) {
        setVerifyMessage({ type: 'error', text: payload.error || 'Failed to cancel subscription.' })
      } else if (payload?.data?.alreadyCancelled) {
        setVerifyMessage({
          type: 'warning',
          text: 'Your subscription is already scheduled to cancel at period end.',
        })
      } else {
        const dateString = payload?.data?.endDate
          ? new Date(payload.data.endDate).toLocaleDateString()
          : 'the end of your billing period'

        setVerifyMessage({
          type: 'success',
          text: `Cancellation confirmed. You keep full access until ${dateString}.`,
        })

        setTimeout(() => {
          window.location.reload()
        }, 1200)
      }
    } catch {
      setVerifyMessage({ type: 'error', text: 'An error occurred. Please try again.' })
    } finally {
      setCancelling(false)
      setShowCancelDialog(false)
    }
  }

  if (authLoading || (isLoading && !data)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
        <InlineAsyncState title="Sign in required" message="Please sign in to view your subscription." onRetry={retry} />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
        <InlineAsyncState title="Could not load subscription data" message={error} onRetry={retry} />
      </div>
    )
  }

  const subscription = data?.subscription ?? null
  const usage = data?.usage ?? EMPTY_USAGE

  const rawPlan = subscription?.plan_id as SubscriptionPlan | undefined
  const planId: SubscriptionPlan = rawPlan && PLAN_LIMITS[rawPlan] ? rawPlan : 'free'
  const limits = PLAN_LIMITS[planId]

  const endDate = subscription?.end_date
    ? new Date(subscription.end_date).toLocaleDateString()
    : null

  const hasDayAccess = Boolean(
    subscription &&
      Number.isInteger(subscription.selected_days) &&
      subscription.selected_days >= 1 &&
      subscription.expiry_date
  )
  const selectedDays = hasDayAccess ? Number(subscription.selected_days) : null
  const purchaseDate = hasDayAccess && subscription.purchase_date ? new Date(subscription.purchase_date) : null
  const expiryDateObject = hasDayAccess ? new Date(subscription.expiry_date) : null
  const expiryDateLabel = expiryDateObject ? expiryDateObject.toLocaleDateString() : endDate
  const now = new Date()
  const remainingMs = expiryDateObject ? Math.max(expiryDateObject.getTime() - now.getTime(), 0) : 0
  const totalWindowMs =
    purchaseDate && expiryDateObject
      ? Math.max(expiryDateObject.getTime() - purchaseDate.getTime(), 0)
      : selectedDays
      ? selectedDays * 24 * 60 * 60 * 1000
      : 0
  const remainingDays = expiryDateObject ? Math.max(Math.ceil(remainingMs / (24 * 60 * 60 * 1000)), 0) : null
  const progressPercent =
    totalWindowMs > 0 ? Math.max(0, Math.min((remainingMs / totalWindowMs) * 100, 100)) : 0

  const isCancelled = Boolean(subscription?.cancel_at_period_end)
  const isPaidPlan = planId !== 'free'

  const alertColorClasses = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    error: 'border-rose-200 bg-rose-50 text-rose-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
  }

  const alertIcons = {
    success: <CheckCircle className="h-5 w-5" />,
    error: <AlertCircle className="h-5 w-5" />,
    warning: <AlertTriangle className="h-5 w-5" />,
  }

  return (
    <div className="pb-24 md:pb-10">
      {showCancelDialog && endDate ? (
        <CancelDialog
          endDate={endDate}
          onConfirm={handleCancelConfirm}
          onClose={() => setShowCancelDialog(false)}
          loading={cancelling}
        />
      ) : null}

      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Subscription and Usage</h1>
            <p className="mt-1 text-sm text-slate-600">Manage your plan and monitor your speaking and writing limits.</p>
          </div>

          <Button
            variant="outline"
            size="small"
            className="h-10 whitespace-nowrap"
            onClick={() => {
              void reload()
            }}
          >
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 pt-6 sm:px-6">
        {verifyMessage ? (
          <div className={`rounded-2xl border px-4 py-3 ${alertColorClasses[verifyMessage.type]}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                {alertIcons[verifyMessage.type]}
                <span>{verifyMessage.text}</span>
              </div>
              {pendingReference ? (
                <Button
                  variant="outline"
                  size="small"
                  className="h-9 whitespace-nowrap border-current bg-transparent"
                  onClick={() => void verifyPayment(pendingReference)}
                  disabled={verifying}
                >
                  {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
                  Check Again
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {error ? (
          <InlineAsyncState
            title="Could not refresh subscription data"
            message={error}
            onRetry={retry}
          />
        ) : null}

        {verifying ? <InlineAsyncState title="Verifying payment..." isLoading /> : null}

        <section className={`surface-card rounded-3xl p-6 sm:p-7 ${isCancelled ? 'border-amber-200' : ''}`}>
          <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span
                className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl border ${
                  isCancelled
                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : 'border-blue-200 bg-blue-50 text-blue-700'
                }`}
              >
                <CreditCard className="h-5 w-5" />
              </span>

              <div>
                <h2 className="text-xl font-semibold tracking-tight text-slate-900 capitalize">{planId} Plan</h2>
                {subscription ? (
                  hasDayAccess ? (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700">
                      <CheckCircle className="h-4 w-4" />
                      {remainingDays ?? 0} days left - expires on {expiryDateLabel}
                    </p>
                  ) : isCancelled ? (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-amber-700">
                      <XCircle className="h-4 w-4" />
                      Cancels at period end - access until {endDate}
                    </p>
                  ) : (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                      <CheckCircle className="h-4 w-4" />
                      Active until {endDate}
                    </p>
                  )
                ) : (
                  <p className="mt-1 text-sm text-slate-600">You are currently on the free tier.</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {planId === 'free' ? (
                <Link href="/#pricing">
                  <Button size="small" className="h-10 whitespace-nowrap">
                    Upgrade Plan
                  </Button>
                </Link>
              ) : (
                <>
                  {hasDayAccess ? (
                    <Link href="/#pricing">
                      <Button variant="outline" size="small" className="h-10 whitespace-nowrap">
                        <ArrowRightLeft className="h-4 w-4" />
                        Renew Access
                      </Button>
                    </Link>
                  ) : !isCancelled ? (
                    <Link href="/#pricing">
                      <Button variant="outline" size="small" className="h-10 whitespace-nowrap">
                        <ArrowRightLeft className="h-4 w-4" />
                        Change Plan
                      </Button>
                    </Link>
                  ) : null}

                  {isPaidPlan && !isCancelled && !hasDayAccess ? (
                    <Button
                      size="small"
                      className="h-10 whitespace-nowrap bg-red-600 from-red-600 to-red-600 hover:bg-red-700 hover:from-red-700 hover:to-red-700"
                      onClick={() => setShowCancelDialog(true)}
                    >
                      <XCircle className="h-4 w-4" />
                      Cancel Plan
                    </Button>
                  ) : null}

                  {isCancelled ? (
                    <Link href="/#pricing">
                      <Button variant="outline" size="small" className="h-10 whitespace-nowrap border-blue-200 text-blue-700 hover:bg-blue-50">
                        <ShieldCheck className="h-4 w-4" />
                        Resubscribe
                      </Button>
                    </Link>
                  ) : null}
                </>
              )}
            </div>
          </div>

          {isCancelled ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Your subscription is cancelled and will not renew. You keep all {planId} plan features until {endDate}.
            </div>
          ) : null}

          {hasDayAccess && selectedDays ? (
            <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:p-5">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900">Time left</p>
                <p className="text-sm font-medium text-blue-700">
                  {remainingDays ?? 0} days remaining
                </p>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-blue-100">
                <div
                  className="h-full rounded-full bg-linear-to-r from-blue-500 to-indigo-600 transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-600">
                {selectedDays}-day access window. Expires on {expiryDateLabel}.
              </p>
            </div>
          ) : null}
        </section>

        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <UsageCard
            title="Speaking Usage"
            icon={Sparkles}
            usage={usage.speaking}
            limits={{ daily: limits.speaking_daily, weekly: limits.speaking_weekly }}
            barColor="bg-blue-600"
          />

          <UsageCard
            title="Writing Usage"
            icon={PenTool}
            usage={usage.writing}
            limits={{ daily: limits.writing_daily, weekly: limits.writing_weekly }}
            barColor="bg-emerald-500"
          />
        </section>

        {planId === 'free' ? (
          <section className="surface-card relative overflow-hidden rounded-3xl border-blue-200 bg-linear-to-br from-blue-600 to-indigo-700 p-6 text-white sm:p-7">
            <div className="pointer-events-none absolute -right-20 -top-16 h-52 w-52 rounded-full bg-white/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-16 h-44 w-44 rounded-full bg-cyan-300/20 blur-3xl" />

            <div className="relative z-10 max-w-2xl">
              <h3 className="text-2xl font-bold tracking-tight">Upgrade to unlock more practice volume</h3>
              <p className="mt-2 text-sm leading-relaxed text-blue-100">
                Access higher daily and weekly limits, faster feedback, and deeper performance insights.
              </p>

              <Link href="/#pricing" className="mt-5 inline-flex">
                <Button
                  size="small"
                  className="h-10 whitespace-nowrap bg-white text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                >
                  View Plans
                </Button>
              </Link>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  )
}

export default function SubscriptionPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
        </div>
      }
    >
      <SubscriptionContent />
    </Suspense>
  )
}

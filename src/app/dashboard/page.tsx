/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import React, { useCallback, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Calendar,
  ChevronRight,
  Clock3,
  Loader2,
  LogOut,
  Mic,
  PenTool,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { NotificationBell } from '@/components/NotificationBell'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'
import { SPEAKING_TIPS } from '@/lib/speakingTipsData'

type MetricStatus = 'good' | 'average' | 'improve'

type Metric = {
  label: string
  value: string
  status: MetricStatus
}

type DashboardStats = {
  overallBand: string
  speakingBand: string
  writingBand: string
  lastPractice: string | null
  speakingMetrics: Metric[]
  writingMetrics: Metric[]
  insights: string[]
  speakingSessions: number
  writingSessions: number
  accessWindow: {
    selectedDays: number
    purchaseDate: string | null
    expiryDate: string
    remainingDays: number
    progressPercent: number
  } | null
}

const TODAY_DAY_OF_YEAR = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000)

function timeAgo(dateString: string | null) {
  if (!dateString) return 'No practice yet'
  const date = new Date(dateString)
  const now = new Date()
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000)

  let interval = seconds / 31536000
  if (interval > 1) return `${Math.floor(interval)} years ago`
  interval = seconds / 2592000
  if (interval > 1) return `${Math.floor(interval)} months ago`
  interval = seconds / 86400
  if (interval > 1) return `${Math.floor(interval)} days ago`
  interval = seconds / 3600
  if (interval > 1) return `${Math.floor(interval)} hours ago`
  interval = seconds / 60
  if (interval > 1) return `${Math.floor(interval)} minutes ago`
  return 'Just now'
}

function getStatus(score: string | number): MetricStatus {
  const numericScore = Number(score)
  if (Number.isNaN(numericScore)) return 'average'
  if (numericScore >= 7.0) return 'good'
  if (numericScore >= 6.0) return 'average'
  return 'improve'
}

function bandMessage(score: string) {
  const value = Number(score)
  if (value >= 7.5) return 'Excellent momentum'
  if (value >= 6.5) return 'Strong progress'
  if (value >= 5.5) return 'Keep practicing daily'
  return 'Start your first full practice'
}

function statusClasses(status: MetricStatus) {
  if (status === 'good') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (status === 'improve') return 'border-rose-200 bg-rose-50 text-rose-700'
  return 'border-amber-200 bg-amber-50 text-amber-700'
}

function ProgressRing({ percentage, score, label }: { percentage: number; score: string; label: string }) {
  const radius = 54
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (Math.min(Math.max(percentage, 0), 100) / 100) * circumference

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div className="relative h-44 w-44">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 140 140" aria-hidden>
          <circle cx="70" cy="70" r={radius} stroke="currentColor" strokeWidth="11" fill="none" className="text-slate-100" />
          <circle
            cx="70"
            cy="70"
            r={radius}
            stroke="currentColor"
            strokeWidth="11"
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="text-blue-600 transition-all duration-1000 ease-out"
          />
        </svg>

        <div className="absolute inset-0 m-4 rounded-full border border-blue-100 bg-white/95 shadow-inner" />

        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-slate-900">
          <span className="text-4xl font-bold tracking-tight">{score}</span>
          <span className="mt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Overall Band</span>
        </div>
      </div>
      <p className="mt-3 text-sm font-medium text-slate-600">{label}</p>
    </div>
  )
}

function StatTile({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <article className="surface-card rounded-2xl p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
        </div>
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-2.5 text-blue-700">
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </article>
  )
}

function SkillCard({
  icon: Icon,
  title,
  score,
  metrics,
  cta,
  href,
  description,
  accent,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  score: string
  metrics: Metric[]
  cta: string
  href: string
  description: string
  accent: string
}) {
  return (
    <article className="surface-card group relative overflow-hidden rounded-3xl p-6 sm:p-7">
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-1 ${accent}`} />

      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-slate-700 shadow-sm">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h3>
            <p className="mt-1 text-sm text-slate-600">{description}</p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Band</p>
          <p className="text-3xl font-bold tracking-tight text-slate-900">{score}</p>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        {metrics.map((metric) => (
          <div key={`${title}-${metric.label}`} className="rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-slate-500">{metric.label}</p>
            <span className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${statusClasses(metric.status)}`}>
              {metric.value}
            </span>
          </div>
        ))}
      </div>

      <Link href={href} className="mt-5 block">
        <Button variant="outline" className="h-11 w-full justify-between whitespace-nowrap border-slate-300 bg-white text-slate-800 hover:border-slate-400">
          <span>{cta}</span>
          <ChevronRight className="h-4 w-4 text-slate-500" />
        </Button>
      </Link>
    </article>
  )
}

function FeedbackSnapshot({ insights }: { insights: string[] }) {
  return (
    <section className="surface-card rounded-3xl p-6 sm:p-7">
      <div className="mb-4 flex items-center gap-2">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-2 text-amber-700">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-slate-900">Coach Insights</h3>
          <p className="text-sm text-slate-600">Personalized feedback from your latest submissions.</p>
        </div>
      </div>

      <div className="space-y-3">
        {insights.length > 0 ? (
          insights.map((insight, index) => (
            <div key={`${index}-${insight.slice(0, 20)}`} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-sm leading-relaxed text-slate-700">{insight}</p>
            </div>
          ))
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Complete a speaking or writing test to unlock your AI coach insights.
          </div>
        )}
      </div>
    </section>
  )
}

function DailyTipCard() {
  const tip = SPEAKING_TIPS[TODAY_DAY_OF_YEAR % SPEAKING_TIPS.length]

  return (
    <section className="surface-card relative overflow-hidden rounded-3xl border-blue-100 p-6 sm:p-7">
      <div className="pointer-events-none absolute -right-20 -top-16 h-48 w-48 rounded-full bg-blue-200/30 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-16 h-44 w-44 rounded-full bg-cyan-200/25 blur-2xl" />

      <div className="relative z-10">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.11em] text-blue-700">
          <Sparkles className="h-3.5 w-3.5" />
          Daily Coach Tip
        </div>

        <p className="text-lg font-medium leading-relaxed text-slate-900">{tip.tip}</p>

        <Link href="/dashboard/speaking-tips" className="mt-5 inline-flex">
          <Button variant="primary" size="small" className="h-10 whitespace-nowrap px-4 text-sm">
            View More Tips
          </Button>
        </Link>
      </div>
    </section>
  )
}

export default function DashboardPage() {
  const { user, profile, signOut, supabase, loading: authLoading } = useAuth()
  const router = useRouter()

  const displayName = (profile as any)?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'Scholar'
  const targetBand = (profile as any)?.target_band || '7.0'

  const [stats, setStats] = useState<DashboardStats>({
    overallBand: '0.0',
    speakingBand: '0.0',
    writingBand: '0.0',
    lastPractice: null,
    speakingSessions: 0,
    writingSessions: 0,
    accessWindow: null,
    speakingMetrics: [
      { label: 'Fluency', value: '-', status: 'average' },
      { label: 'Pronunciation', value: '-', status: 'average' },
      { label: 'Vocabulary', value: '-', status: 'average' },
    ],
    writingMetrics: [
      { label: 'Task Response', value: '-', status: 'average' },
      { label: 'Grammar', value: '-', status: 'average' },
      { label: 'Coherence', value: '-', status: 'average' },
    ],
    insights: [],
  })

  const handleLogout = async () => {
    await signOut()
    router.push('/login')
  }

  const loadDashboardStats = useCallback(
    async (signal: AbortSignal) => {
      if (!user) return

      const speakingResult = await supabase
        .from('speaking_submissions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5)

      if (speakingResult.error) {
        throw new Error(speakingResult.error.message || 'Failed to load speaking data')
      }

      const writingResult = await supabase
        .from('writing_submissions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5)

      if (writingResult.error) {
        throw new Error(writingResult.error.message || 'Failed to load writing data')
      }

      const subscriptionResult = await supabase
        .from('subscriptions')
        .select('selected_days, purchase_date, expiry_date, end_date')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .gt('end_date', new Date().toISOString())
        .order('end_date', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (subscriptionResult.error) {
        throw new Error(subscriptionResult.error.message || 'Failed to load subscription data')
      }

      const speakingData = speakingResult.data || []
      const writingData = writingResult.data || []
      const activeSubscription = subscriptionResult.data

      let lastDate: string | null = null
      if (speakingData.length > 0 && writingData.length > 0) {
        lastDate =
          new Date(speakingData[0].created_at) > new Date(writingData[0].created_at)
            ? speakingData[0].created_at
            : writingData[0].created_at
      } else if (speakingData.length > 0) {
        lastDate = speakingData[0].created_at
      } else if (writingData.length > 0) {
        lastDate = writingData[0].created_at
      }

      const avgSpeaking =
        speakingData.length > 0
          ? speakingData.reduce((acc, curr) => acc + Number(curr.overall_band), 0) / speakingData.length
          : 0

      const avgWriting =
        writingData.length > 0
          ? writingData.reduce((acc, curr) => acc + Number(curr.overall_band), 0) / writingData.length
          : 0

      let overall = 0
      if (avgSpeaking > 0 && avgWriting > 0) overall = (avgSpeaking + avgWriting) / 2
      else if (avgSpeaking > 0) overall = avgSpeaking
      else if (avgWriting > 0) overall = avgWriting

      const latestSpeaking = speakingData[0]
      const latestWriting = writingData[0]

      let insights: string[] = []
      const latestSubmission =
        latestSpeaking && latestWriting
          ? new Date(latestSpeaking.created_at) > new Date(latestWriting.created_at)
            ? latestSpeaking
            : latestWriting
          : latestSpeaking || latestWriting

      if (latestSubmission && latestSubmission.feedback && Array.isArray(latestSubmission.feedback.improvements)) {
        insights = latestSubmission.feedback.improvements.slice(0, 3)
      }

      if (signal.aborted) return

      let accessWindow: DashboardStats['accessWindow'] = null
      if (
        activeSubscription &&
        Number.isInteger(activeSubscription.selected_days) &&
        Number(activeSubscription.selected_days) >= 1 &&
        activeSubscription.expiry_date
      ) {
        const selectedDays = Number(activeSubscription.selected_days)
        const purchaseDate = activeSubscription.purchase_date
        const expiryDate = new Date(activeSubscription.expiry_date)
        const now = new Date()
        const remainingMs = Math.max(expiryDate.getTime() - now.getTime(), 0)
        const totalWindowMs = purchaseDate
          ? Math.max(expiryDate.getTime() - new Date(purchaseDate).getTime(), 0)
          : selectedDays * 24 * 60 * 60 * 1000

        accessWindow = {
          selectedDays,
          purchaseDate: purchaseDate ?? null,
          expiryDate: expiryDate.toISOString(),
          remainingDays: Math.max(Math.ceil(remainingMs / (24 * 60 * 60 * 1000)), 0),
          progressPercent:
            totalWindowMs > 0 ? Math.max(0, Math.min((remainingMs / totalWindowMs) * 100, 100)) : 0,
        }
      }

      setStats({
        overallBand: overall > 0 ? overall.toFixed(1) : '0.0',
        speakingBand: avgSpeaking > 0 ? avgSpeaking.toFixed(1) : '0.0',
        writingBand: avgWriting > 0 ? avgWriting.toFixed(1) : '0.0',
        lastPractice: lastDate,
        speakingSessions: speakingData.length,
        writingSessions: writingData.length,
        accessWindow,
        speakingMetrics: latestSpeaking
          ? [
              {
                label: 'Fluency',
                value: String(latestSpeaking.fluency || '-'),
                status: getStatus(latestSpeaking.fluency),
              },
              {
                label: 'Pronunciation',
                value: String(latestSpeaking.pronunciation || '-'),
                status: getStatus(latestSpeaking.pronunciation),
              },
              {
                label: 'Vocabulary',
                value: String(latestSpeaking.vocabulary || '-'),
                status: getStatus(latestSpeaking.vocabulary),
              },
            ]
          : [
              { label: 'Fluency', value: '-', status: 'average' },
              { label: 'Pronunciation', value: '-', status: 'average' },
              { label: 'Vocabulary', value: '-', status: 'average' },
            ],
        writingMetrics: latestWriting
          ? [
              {
                label: 'Task Response',
                value: String(latestWriting.task_response || '-'),
                status: getStatus(latestWriting.task_response),
              },
              {
                label: 'Grammar',
                value: String(latestWriting.grammar_accuracy || '-'),
                status: getStatus(latestWriting.grammar_accuracy),
              },
              {
                label: 'Coherence',
                value: String(latestWriting.coherence_cohesion || '-'),
                status: getStatus(latestWriting.coherence_cohesion),
              },
            ]
          : [
              { label: 'Task Response', value: '-', status: 'average' },
              { label: 'Grammar', value: '-', status: 'average' },
              { label: 'Coherence', value: '-', status: 'average' },
            ],
        insights,
      })
    },
    [supabase, user]
  )

  const { error, retry } = useAsyncResource<void>(loadDashboardStats, {
    enabled: Boolean(user),
    watch: [user?.id],
    pageKey: 'dashboard-home',
    timeoutMs: 12000,
  })

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
        <InlineAsyncState title="Sign in required" message="Please sign in to view your dashboard." onRetry={retry} />
      </div>
    )
  }

  const totalSessions = stats.speakingSessions + stats.writingSessions
  const activeSkillsCount = (stats.speakingSessions > 0 ? 1 : 0) + (stats.writingSessions > 0 ? 1 : 0)

  return (
    <div className="pb-24 md:pb-10">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Welcome back, {displayName}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-700">Academic Track</span>
              <span className="text-slate-500">
                Target band: <span className="font-semibold text-slate-900">{targetBand}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell />

            <Link href="/dashboard/history" className="hidden md:inline-flex">
              <Button variant="outline" className="h-10 whitespace-nowrap px-4 text-sm">
                <TrendingUp className="h-4 w-4" />
                History
              </Button>
            </Link>

            <div className="hidden h-10 w-10 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-sm font-bold text-blue-700 sm:flex">
              {displayName[0].toUpperCase()}
            </div>

            <button
              onClick={handleLogout}
              className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 pt-6 sm:px-6">
        {error ? <InlineAsyncState title="Could not refresh dashboard metrics" message={error} onRetry={retry} /> : null}

        <section className="surface-card relative overflow-hidden rounded-3xl p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-2/5 bg-linear-to-l from-blue-50/90 to-transparent md:block" />

          <div className="relative z-10 grid items-center gap-8 md:grid-cols-[1.2fr_auto]">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.1em] text-slate-600">
                <Clock3 className="h-3.5 w-3.5 text-blue-600" />
                Last practice: {timeAgo(stats.lastPractice)}
              </div>

              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Your IELTS performance dashboard</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Keep your momentum with focused speaking and writing sessions. Choose your next practice and improve your band score consistently.
              </p>

              <p className="mt-3 text-sm font-medium text-blue-700">{bandMessage(stats.overallBand)}</p>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/dashboard/speaking">
                  <Button className="h-11 whitespace-nowrap px-5 text-sm">
                    <Mic className="h-4 w-4" />
                    Start Speaking
                  </Button>
                </Link>
                <Link href="/dashboard/writing">
                  <Button variant="outline" className="h-11 whitespace-nowrap px-5 text-sm">
                    <PenTool className="h-4 w-4" />
                    Start Writing
                  </Button>
                </Link>
              </div>
            </div>

            <ProgressRing percentage={(Number(stats.overallBand) / 9) * 100} score={stats.overallBand} label={bandMessage(stats.overallBand)} />
          </div>
        </section>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <StatTile icon={Target} label="Target Band" value={String(targetBand)} />
          <StatTile icon={TrendingUp} label="Total Sessions" value={String(totalSessions)} />
          <StatTile icon={Calendar} label="Active Skills" value={`${activeSkillsCount}/2`} />
        </section>

        {stats.accessWindow ? (
          <section className="surface-card rounded-3xl border border-blue-100 p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-slate-900">Access Window</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {stats.accessWindow.remainingDays} days left • Expires on{' '}
                  {new Date(stats.accessWindow.expiryDate).toLocaleDateString()}
                </p>
              </div>
              <Link href="/#pricing">
                <Button size="small" className="h-10 whitespace-nowrap">
                  Renew Access
                </Button>
              </Link>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-blue-100">
              <div
                className="h-full rounded-full bg-linear-to-r from-blue-500 to-indigo-600 transition-all duration-500"
                style={{ width: `${stats.accessWindow.progressPercent}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-600">
              {stats.accessWindow.selectedDays}-day one-time plan
            </p>
          </section>
        ) : null}

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SkillCard
            icon={Mic}
            title="Speaking"
            description="Build fluency, pronunciation, and natural delivery."
            score={stats.speakingBand}
            accent="bg-linear-to-r from-sky-500 to-blue-600"
            href="/dashboard/speaking"
            cta="Practice Speaking"
            metrics={stats.speakingMetrics}
          />

          <SkillCard
            icon={PenTool}
            title="Writing"
            description="Improve structure, grammar, and response quality."
            score={stats.writingBand}
            accent="bg-linear-to-r from-indigo-500 to-violet-600"
            href="/dashboard/writing"
            cta="Practice Writing"
            metrics={stats.writingMetrics}
          />
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <FeedbackSnapshot insights={stats.insights} />
          <DailyTipCard />
        </section>
      </main>
    </div>
  )
}

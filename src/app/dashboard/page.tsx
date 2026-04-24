/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import React, { useCallback, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Bot,
  Calendar,
  ChevronRight,
  Clock3,
  Lock,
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

type RecentActivity = {
  type: 'speaking' | 'writing'
  score: string
  date: string
  id: string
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
  recentActivity: RecentActivity[]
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
  return 'Start your first practice'
}

function ProgressRing({ percentage, score, label, size = "large" }: { percentage: number; score: string; label: string; size?: "small" | "large" }) {
  const radius = size === "large" ? 54 : 38
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (Math.min(Math.max(percentage, 0), 100) / 100) * circumference
  const widthHeight = size === "large" ? "h-44 w-44" : "h-28 w-28"
  const viewBox = size === "large" ? "0 0 140 140" : "0 0 100 100"
  const cxCy = size === "large" ? 70 : 50
  const strokeWidth = size === "large" ? 11 : 8

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div className={`relative ${widthHeight}`}>
        <svg className="h-full w-full -rotate-90" viewBox={viewBox} aria-hidden>
          <circle cx={cxCy} cy={cxCy} r={radius} stroke="currentColor" strokeWidth={strokeWidth} fill="none" className="text-slate-100" />
          <circle
            cx={cxCy}
            cy={cxCy}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="text-blue-600 transition-all duration-1000 ease-out"
          />
        </svg>

        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-slate-900">
          <span className={`${size === "large" ? "text-5xl" : "text-3xl"} font-extrabold tracking-tight`}>{score}</span>
          <span className={`mt-1 text-xs font-bold uppercase tracking-[0.15em] text-slate-500`}>Overall</span>
        </div>
      </div>
      {label && <p className="mt-3 text-center text-sm font-semibold text-slate-600 line-clamp-1 px-2">{label}</p>}
    </div>
  )
}

function StatTile({ icon: Icon, label, value, color = "blue" }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; color?: "blue" | "emerald" | "amber" | "indigo" }) {
  const colorClasses = {
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-100",
  }

  return (
    <article className="surface-card flex items-center gap-4 rounded-2xl p-4">
      <div className={`rounded-xl border p-2.5 ${colorClasses[color]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="text-xl font-extrabold tracking-tight text-slate-900">{value}</p>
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
    <article className="surface-card group relative flex flex-col overflow-hidden rounded-2xl p-5">
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-1 ${accent}`} />

      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-xs">
            <Icon className="h-4 w-4" />
          </div>
          <h3 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h3>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold tracking-tight text-slate-900">{score}</p>
        </div>
      </div>

      <p className="mb-5 text-sm leading-relaxed text-slate-600">{description}</p>

      <div className="grid gap-3 grid-cols-3">
        {metrics.map((metric) => (
          <div key={`${title}-${metric.label}`} className="rounded-xl border border-slate-100 bg-slate-50/50 px-2 py-2 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 truncate mb-1">{metric.label}</p>
            <span className={`text-sm font-extrabold ${metric.status === 'improve' ? 'text-rose-600' : metric.status === 'good' ? 'text-emerald-600' : 'text-amber-600'}`}>
              {metric.value}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-auto pt-6">
        <Link href={href} className="block">
          <Button variant="outline" className="h-10 w-full justify-between text-sm font-semibold border-slate-200 bg-white text-slate-800 hover:bg-slate-50">
            <span>{cta}</span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Button>
        </Link>
      </div>
    </article>
  )
}

function FeedbackSnapshot({ insights }: { insights: string[] }) {
  return (
    <section className="surface-card flex flex-col rounded-2xl p-5">
      <div className="mb-4 flex items-center gap-2">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-700">
          <Sparkles className="h-4 w-4" />
        </div>
        <h3 className="text-base font-semibold tracking-tight text-slate-900">Coach Insights</h3>
      </div>

      <div className="space-y-3">
        {insights.length > 0 ? (
          insights.map((insight, index) => (
            <div key={`${index}-${insight.slice(0, 20)}`} className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3">
              <p className="text-sm leading-relaxed font-medium text-slate-700">{insight}</p>
            </div>
          ))
        ) : (
          <div className="rounded-xl border border-slate-100 bg-slate-50/30 px-4 py-6 text-center">
            <p className="text-sm text-slate-500 italic">Complete a test to unlock AI insights.</p>
          </div>
        )}
      </div>
    </section>
  )
}

function DailyTipCard() {
  const tip = SPEAKING_TIPS[TODAY_DAY_OF_YEAR % SPEAKING_TIPS.length]

  return (
    <section className="surface-card relative flex flex-col overflow-hidden rounded-2xl border-blue-50 p-5">
      <div className="mb-3 flex items-center gap-2">
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-700">
          <Bot className="h-4 w-4" />
        </div>
        <h3 className="text-base font-semibold tracking-tight text-slate-900">Daily Tip</h3>
      </div>

      <p className="text-sm font-semibold leading-relaxed text-slate-700 line-clamp-3 mb-5">{tip.tip}</p>

      <div className="mt-auto">
        <Link href="/dashboard/speaking-tips">
          <Button variant="outline" size="small" className="h-9 w-full text-xs uppercase tracking-widest font-bold">
            Read More
          </Button>
        </Link>
      </div>
    </section>
  )
}

function RecentActivityList({ activities }: { activities: RecentActivity[] }) {
  return (
    <section className="surface-card rounded-2xl p-5">
      <h3 className="mb-4 text-base font-semibold tracking-tight text-slate-900">Recent Activity</h3>
      <div className="space-y-3">
        {activities.length > 0 ? (
          activities.map((activity) => (
            <div key={activity.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 px-3 py-2.5">
              <div className="flex items-center gap-3">
                <div className={`rounded-lg p-1.5 ${activity.type === 'speaking' ? 'bg-sky-100 text-sky-700' : 'bg-indigo-100 text-indigo-700'}`}>
                  {activity.type === 'speaking' ? <Mic className="h-3.5 w-3.5" /> : <PenTool className="h-3.5 w-3.5" />}
                </div>
                <div>
                  <p className="text-sm font-bold capitalize text-slate-900">{activity.type}</p>
                  <p className="text-xs font-medium text-slate-500">{timeAgo(activity.date)}</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-base font-extrabold text-slate-900">{activity.score}</span>
              </div>
            </div>
          ))
        ) : (
          <div className="py-4 text-center">
            <p className="text-xs text-slate-500 italic">No recent activity found.</p>
          </div>
        )}
      </div>
      {activities.length > 0 && (
        <Link href="/dashboard/history" className="mt-5 block text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-blue-600 hover:text-blue-700 transition-colors">View Full History</span>
        </Link>
      )}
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
    recentActivity: [],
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

      const [speakingResult, writingResult, subscriptionResult] = await Promise.all([
        supabase
          .from('speaking_submissions')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('writing_submissions')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('subscriptions')
          .select('selected_days, purchase_date, expiry_date, end_date')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .gt('end_date', new Date().toISOString())
          .order('end_date', { ascending: false })
          .limit(1)
          .maybeSingle()
      ])

      if (speakingResult.error) throw new Error(speakingResult.error.message)
      if (writingResult.error) throw new Error(writingResult.error.message)
      if (subscriptionResult.error) throw new Error(subscriptionResult.error.message)

      const speakingData = speakingResult.data || []
      const writingData = writingResult.data || []
      const activeSubscription = subscriptionResult.data

      const recentActivity: RecentActivity[] = [
        ...speakingData.map(s => ({ type: 'speaking' as const, score: s.overall_band, date: s.created_at, id: s.id })),
        ...writingData.map(w => ({ type: 'writing' as const, score: w.overall_band, date: w.created_at, id: w.id }))
      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 4)

      let lastDate: string | null = null
      if (recentActivity.length > 0) {
        lastDate = recentActivity[0].date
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
        recentActivity,
        accessWindow,
        speakingMetrics: latestSpeaking
          ? [
              { label: 'Fluency', value: String(latestSpeaking.fluency || '-'), status: getStatus(latestSpeaking.fluency) },
              { label: 'Pronunciation', value: String(latestSpeaking.pronunciation || '-'), status: getStatus(latestSpeaking.pronunciation) },
              { label: 'Vocabulary', value: String(latestSpeaking.vocabulary || '-'), status: getStatus(latestSpeaking.vocabulary) },
            ]
          : [
              { label: 'Fluency', value: '-', status: 'average' },
              { label: 'Pronunciation', value: '-', status: 'average' },
              { label: 'Vocabulary', value: '-', status: 'average' },
            ],
        writingMetrics: latestWriting
          ? [
              { label: 'Task Response', value: String(latestWriting.task_response || '-'), status: getStatus(latestWriting.task_response) },
              { label: 'Grammar', value: String(latestWriting.grammar_accuracy || '-'), status: getStatus(latestWriting.grammar_accuracy) },
              { label: 'Coherence', value: String(latestWriting.coherence_cohesion || '-'), status: getStatus(latestWriting.coherence_cohesion) },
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
  const aiTutorEligible = Boolean(
    stats.accessWindow &&
      stats.accessWindow.selectedDays >= 7 &&
      stats.accessWindow.remainingDays > 0
  )

  return (
    <div className="pb-24 md:pb-10">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-200">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Dashboard</h1>
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-blue-600 uppercase tracking-wider">Academic</span>
                <span className="h-1 w-1 rounded-full bg-slate-300" />
                <span className="text-slate-500 font-medium">Target: <span className="font-bold text-slate-900">{targetBand}</span></span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell />
            <div className="hidden h-9 w-9 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-xs font-bold text-blue-700 sm:flex">
              {displayName[0].toUpperCase()}
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 transition"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-6 p-4 md:grid-cols-12 sm:p-6">
        {error ? (
          <div className="md:col-span-12">
            <InlineAsyncState title="Refresh error" message={error} onRetry={retry} />
          </div>
        ) : null}

        {/* Column 1: Main Stats & Skill Progress */}
        <div className="md:col-span-8 flex flex-col gap-6">
          {/* Top Row: Welcome & Quick Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2 flex flex-col justify-center">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Hello, {displayName}!</h2>
              <p className="mt-1 text-sm text-slate-500">
                You've completed <span className="font-semibold text-slate-900">{totalSessions}</span> sessions so far.
              </p>
            </div>
            <div className="sm:col-span-2 grid grid-cols-2 gap-3">
              <StatTile icon={Target} label="Target" value={targetBand} color="indigo" />
              <StatTile icon={Clock3} label="Last Test" value={timeAgo(stats.lastPractice).split(' ')[0] + ' ' + (timeAgo(stats.lastPractice).split(' ')[1] || '')} color="amber" />
            </div>
          </div>

          {/* Performance Overview */}
          <section className="surface-card relative overflow-hidden rounded-2xl p-6">
            <div className="grid items-center gap-8 sm:grid-cols-[1fr_auto]">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Overall Performance</h3>
                <p className="mt-1 text-sm text-slate-600">Based on your recent speaking and writing attempts.</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/dashboard/speaking" className="flex-1 min-w-[140px]">
                    <Button className="w-full h-10 text-xs font-semibold">
                      <Mic className="h-3.5 w-3.5" />
                      Speaking Practice
                    </Button>
                  </Link>
                  <Link href="/dashboard/writing" className="flex-1 min-w-[140px]">
                    <Button variant="outline" className="w-full h-10 text-xs font-semibold bg-white">
                      <PenTool className="h-3.5 w-3.5" />
                      Writing Practice
                    </Button>
                  </Link>
                </div>
              </div>
              <ProgressRing 
                percentage={(Number(stats.overallBand) / 9) * 100} 
                score={stats.overallBand} 
                label={bandMessage(stats.overallBand)} 
              />
            </div>
          </section>

          {/* Skill Cards */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <SkillCard
              icon={Mic}
              title="Speaking"
              description="Fluency, pronunciation, and delivery."
              score={stats.speakingBand}
              accent="bg-sky-500"
              href="/dashboard/speaking"
              cta="Practice Now"
              metrics={stats.speakingMetrics}
            />
            <SkillCard
              icon={PenTool}
              title="Writing"
              description="Structure, grammar, and quality."
              score={stats.writingBand}
              accent="bg-indigo-500"
              href="/dashboard/writing"
              cta="Practice Now"
              metrics={stats.writingMetrics}
            />
          </div>

          {/* Recent Activity (Moved to main column) */}
          <RecentActivityList activities={stats.recentActivity} />
        </div>

        {/* Column 2: Sidebar (Secondary Info) */}
        <div className="md:col-span-4 flex flex-col gap-6">
          {/* Subscription / AI Tutor */}
          <section className="surface-card border-blue-50 p-5">
             <div className="mb-4 flex items-center justify-between">
               <div className="flex items-center gap-2">
                 <div className="rounded-lg bg-blue-600/10 p-1.5 text-blue-600">
                   <Sparkles className="h-4 w-4" />
                 </div>
                 <h3 className="text-sm font-bold text-slate-900">AI Tutor Guided</h3>
               </div>
               {aiTutorEligible ? (
                 <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
               ) : (
                 <Lock className="h-3.5 w-3.5 text-slate-400" />
               )}
             </div>

             <div className="mb-5 space-y-4">
               {stats.accessWindow ? (
                 <div>
                   <div className="mb-2 flex justify-between text-xs font-bold uppercase tracking-widest">
                     <span className="text-slate-500">Days Remaining</span>
                     <span className="text-blue-600">{stats.accessWindow.remainingDays} days</span>
                   </div>
                   <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                     <div 
                       className="h-full bg-blue-600 transition-all duration-500" 
                       style={{ width: `${stats.accessWindow.progressPercent}%` }}
                     />
                   </div>
                 </div>
               ) : (
                 <div className="rounded-lg bg-slate-50 p-3 text-center">
                   <p className="text-xs text-slate-500 italic">No active subscription found.</p>
                 </div>
               )}
             </div>

             <Link href={aiTutorEligible ? '/ai-tutor' : '/#pricing'}>
               <Button className="w-full h-11 text-sm font-bold uppercase tracking-wider" variant={aiTutorEligible ? "primary" : "outline"}>
                 {aiTutorEligible ? "Open AI Tutor" : "Get Full Access"}
               </Button>
             </Link>
          </section>

          {/* Insights */}
          <FeedbackSnapshot insights={stats.insights} />

          {/* Daily Tip */}
          <DailyTipCard />
        </div>
      </main>
    </div>
  )
}

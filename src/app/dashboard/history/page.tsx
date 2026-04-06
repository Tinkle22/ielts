"use client"

import React, { useCallback, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronRight,
  Clock3,
  Loader2,
  Minus,
  Mic,
  PenTool,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/context/AuthContext'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'

type TimeRange = '7d' | '30d' | 'all'
type SkillFilter = 'all' | 'speaking' | 'writing'

type TrendDirection = 'up' | 'down' | 'stable'

type HistoryItemType = {
  id: string
  type: 'Speaking' | 'Writing'
  subType: string
  date: string
  timestamp: Date
  score: number
  status: 'improved' | 'stable' | 'needs_work' | 'average'
}

type ChartDataPoint = {
  date: string
  fullDate: string
  speaking: number | null
  writing: number | null
  avg: number | null
  timestamp: number
}

type HistoryStats = {
  avgScore: number
  totalTests: number
  speakingAvg: number
  writingAvg: number
  speakingPrev: number
  writingPrev: number
}

const PAGE_LOAD_TIMESTAMP = Date.now()

function getTrendDirection(current: number, previous: number): TrendDirection {
  if (current > previous) return 'up'
  if (current < previous) return 'down'
  return 'stable'
}

function formatTrend(current: number, previous: number) {
  const diff = Number((current - previous).toFixed(1))
  if (diff > 0) return `+${diff}`
  return `${diff}`
}

function TimeRangeButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-all ${
        active
          ? 'bg-slate-900 text-white shadow-[0_10px_20px_-14px_rgba(15,23,42,0.9)]'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      }`}
    >
      {label}
    </button>
  )
}

function FilterPill({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-8 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-all ${
        active
          ? 'bg-blue-600 text-white shadow-[0_10px_20px_-14px_rgba(37,99,235,0.9)]'
          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
      }`}
    >
      {label}
    </button>
  )
}

function MetricCard({
  title,
  value,
  trend,
  trendValue,
  icon: Icon,
}: {
  title: string
  value: string
  trend: TrendDirection
  trendValue: string
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <article className="surface-card rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
        </div>
        <span className="rounded-xl border border-blue-100 bg-blue-50 p-2.5 text-blue-700">
          <Icon className="h-4 w-4" />
        </span>
      </div>

      <div className="mt-4 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold">
        {trend === 'up' ? <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" /> : null}
        {trend === 'down' ? <ArrowDownRight className="h-3.5 w-3.5 text-rose-600" /> : null}
        {trend === 'stable' ? <Minus className="h-3.5 w-3.5 text-slate-500" /> : null}
        <span
          className={`${
            trend === 'up' ? 'text-emerald-700' : trend === 'down' ? 'text-rose-700' : 'text-slate-600'
          }`}
        >
          {trendValue}
        </span>
      </div>
    </article>
  )
}

function HistoryItemRow({ item }: { item: HistoryItemType }) {
  const statusClasses =
    item.status === 'improved'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : item.status === 'needs_work'
        ? 'border-rose-200 bg-rose-50 text-rose-700'
        : item.status === 'stable'
          ? 'border-blue-200 bg-blue-50 text-blue-700'
          : 'border-slate-200 bg-slate-100 text-slate-600'

  return (
    <Link
      href={`/feedback?id=${item.id}&type=${item.type.toLowerCase()}`}
      className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 transition-all hover:border-blue-200 hover:bg-blue-50/35"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
            item.score >= 7
              ? 'bg-emerald-100 text-emerald-700'
              : item.score >= 6
                ? 'bg-amber-100 text-amber-700'
                : 'bg-rose-100 text-rose-700'
          }`}
        >
          {item.score.toFixed(1)}
        </span>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">
            {item.type}
            <span className="mx-2 text-slate-300">.</span>
            <span className="text-slate-600">{item.subType}</span>
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock3 className="h-3 w-3" />
            {item.date}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span className={`hidden rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize sm:inline-flex ${statusClasses}`}>
          {item.status.replace('_', ' ')}
        </span>
        <ChevronRight className="h-4.5 w-4.5 text-slate-400 transition-colors group-hover:text-blue-600" />
      </div>
    </Link>
  )
}

function SkillBar({ label, score, previous }: { label: string; score: number; previous: number }) {
  const trendDirection = getTrendDirection(score, previous)
  const progressWidth = Math.min((score / 9) * 100, 100)

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-900">{score.toFixed(1)}</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${
            score >= 7 ? 'bg-emerald-500' : score >= 6 ? 'bg-amber-500' : 'bg-rose-500'
          }`}
          style={{ width: `${progressWidth}%` }}
        />
      </div>
      <div className="text-xs font-medium">
        <span className={trendDirection === 'up' ? 'text-emerald-700' : trendDirection === 'down' ? 'text-rose-700' : 'text-slate-600'}>
          {formatTrend(score, previous)} from previous score
        </span>
      </div>
    </div>
  )
}

export default function HistoryPage() {
  const { user, supabase, loading: authLoading } = useAuth()

  const [timeRange, setTimeRange] = useState<TimeRange>('30d')
  const [skillFilter, setSkillFilter] = useState<SkillFilter>('all')
  const [chartMetric, setChartMetric] = useState<'avg' | 'speaking' | 'writing'>('avg')
  const [historyItems, setHistoryItems] = useState<HistoryItemType[]>([])
  const [chartData, setChartData] = useState<ChartDataPoint[]>([])

  const [stats, setStats] = useState<HistoryStats>({
    avgScore: 0,
    totalTests: 0,
    speakingAvg: 0,
    writingAvg: 0,
    speakingPrev: 0,
    writingPrev: 0,
  })

  const loadHistoryData = useCallback(
    async (signal: AbortSignal) => {
      if (!user) return

      const speakingResult = await supabase
        .from('speaking_submissions')
        .select('id, created_at, overall_band')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (speakingResult.error) {
        throw new Error(speakingResult.error.message || 'Failed to load speaking history')
      }

      const writingResult = await supabase
        .from('writing_submissions')
        .select('id, created_at, overall_band')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (writingResult.error) {
        throw new Error(writingResult.error.message || 'Failed to load writing history')
      }

      const speakingData = speakingResult.data ?? []
      const writingData = writingResult.data ?? []

      const formatDate = (dateString: string) => {
        const date = new Date(dateString)
        return new Intl.DateTimeFormat('en-US', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: 'numeric',
        }).format(date)
      }

      const allItems: HistoryItemType[] = []

      speakingData.forEach((item, index) => {
        const prevScore = speakingData[index + 1]?.overall_band
        let status: HistoryItemType['status'] = 'stable'

        if (typeof prevScore === 'number') {
          if (Number(item.overall_band) > Number(prevScore)) status = 'improved'
          else if (Number(item.overall_band) < Number(prevScore)) status = 'needs_work'
        }

        allItems.push({
          id: item.id,
          type: 'Speaking',
          subType: 'Practice',
          date: formatDate(item.created_at),
          timestamp: new Date(item.created_at),
          score: Number(item.overall_band),
          status,
        })
      })

      writingData.forEach((item, index) => {
        const prevScore = writingData[index + 1]?.overall_band
        let status: HistoryItemType['status'] = 'stable'

        if (typeof prevScore === 'number') {
          if (Number(item.overall_band) > Number(prevScore)) status = 'improved'
          else if (Number(item.overall_band) < Number(prevScore)) status = 'needs_work'
        }

        allItems.push({
          id: item.id,
          type: 'Writing',
          subType: 'Practice',
          date: formatDate(item.created_at),
          timestamp: new Date(item.created_at),
          score: Number(item.overall_band),
          status,
        })
      })

      allItems.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())

      const totalTests = allItems.length
      const avgScore =
        totalTests > 0 ? allItems.reduce((acc, curr) => acc + Number(curr.score), 0) / totalTests : 0

      const speakingScores = speakingData.map((entry) => Number(entry.overall_band))
      const writingScores = writingData.map((entry) => Number(entry.overall_band))

      const speakingAvg =
        speakingScores.length > 0
          ? speakingScores.reduce((acc, value) => acc + value, 0) / speakingScores.length
          : 0
      const writingAvg =
        writingScores.length > 0
          ? writingScores.reduce((acc, value) => acc + value, 0) / writingScores.length
          : 0

      const dayMap = new Map<string, { speaking: number[]; writing: number[]; timestamp: number }>()

      allItems.forEach((item) => {
        const dateKey = item.timestamp.toISOString().split('T')[0]
        if (!dayMap.has(dateKey)) {
          dayMap.set(dateKey, {
            speaking: [],
            writing: [],
            timestamp: item.timestamp.getTime(),
          })
        }

        const entry = dayMap.get(dateKey)
        if (!entry) return

        if (item.type === 'Speaking') entry.speaking.push(item.score)
        else entry.writing.push(item.score)
      })

      const chartPoints: ChartDataPoint[] = Array.from(dayMap.entries())
        .map(([key, value]) => {
          const speakingDailyAvg = value.speaking.length
            ? value.speaking.reduce((acc, score) => acc + score, 0) / value.speaking.length
            : null
          const writingDailyAvg = value.writing.length
            ? value.writing.reduce((acc, score) => acc + score, 0) / value.writing.length
            : null

          let dayAvg: number | null = null
          if (speakingDailyAvg !== null && writingDailyAvg !== null) {
            dayAvg = (speakingDailyAvg + writingDailyAvg) / 2
          } else if (speakingDailyAvg !== null) {
            dayAvg = speakingDailyAvg
          } else if (writingDailyAvg !== null) {
            dayAvg = writingDailyAvg
          }

          return {
            date: new Date(value.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            fullDate: key,
            speaking: speakingDailyAvg,
            writing: writingDailyAvg,
            avg: dayAvg,
            timestamp: value.timestamp,
          }
        })
        .sort((a, b) => a.timestamp - b.timestamp)

      if (signal.aborted) return

      setHistoryItems(allItems)
      setChartData(chartPoints)
      setStats({
        avgScore,
        totalTests,
        speakingAvg,
        writingAvg,
        speakingPrev: speakingScores[1] ?? speakingScores[0] ?? 0,
        writingPrev: writingScores[1] ?? writingScores[0] ?? 0,
      })
    },
    [supabase, user]
  )

  const { isLoading, error, retry } = useAsyncResource<void>(loadHistoryData, {
    enabled: Boolean(user),
    watch: [user?.id],
    pageKey: 'dashboard-history',
    timeoutMs: 12000,
  })

  const cutoffTimestamp = useMemo(() => {
    if (timeRange === 'all') return null
    const days = timeRange === '7d' ? 7 : 30
    return PAGE_LOAD_TIMESTAMP - days * 24 * 60 * 60 * 1000
  }, [timeRange])

  const filteredHistory = useMemo(() => {
    return historyItems.filter((item) => {
      const matchesSkill =
        skillFilter === 'all' ? true : item.type.toLowerCase() === skillFilter
      const matchesRange = cutoffTimestamp === null ? true : item.timestamp.getTime() >= cutoffTimestamp
      return matchesSkill && matchesRange
    })
  }, [historyItems, skillFilter, cutoffTimestamp])

  const filteredChartData = useMemo(() => {
    const base = cutoffTimestamp === null ? chartData : chartData.filter((point) => point.timestamp >= cutoffTimestamp)
    if (timeRange === '7d') return base.slice(-7)
    if (timeRange === '30d') return base.slice(-30)
    return base
  }, [chartData, cutoffTimestamp, timeRange])

  const speakingTrend = getTrendDirection(stats.speakingAvg, stats.speakingPrev)
  const writingTrend = getTrendDirection(stats.writingAvg, stats.writingPrev)
  const averageTrend = getTrendDirection(stats.avgScore, (stats.speakingPrev + stats.writingPrev) / 2)

  if (authLoading || (isLoading && historyItems.length === 0)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
        <InlineAsyncState title="Sign in required" message="Please sign in to view your history." onRetry={retry} />
      </div>
    )
  }

  if (error && historyItems.length === 0) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
        <InlineAsyncState title="Could not load history" message={error} onRetry={retry} />
      </div>
    )
  }

  const hasHistory = historyItems.length > 0

  if (!isLoading && !error && !hasHistory) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center justify-center px-4 text-center sm:px-6">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-blue-100 bg-blue-50 text-blue-600">
          <TrendingUp className="h-10 w-10" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">No history yet</h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
          Start your first practice session to unlock score trends, progress insights, and activity history.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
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
    )
  }

  return (
    <div className="pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Performance History</h1>
            <p className="mt-1 text-sm text-slate-600">Review score trends and recent IELTS practice activity.</p>
          </div>

          <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
            <TimeRangeButton active={timeRange === '7d'} label="Last 7 Days" onClick={() => setTimeRange('7d')} />
            <TimeRangeButton active={timeRange === '30d'} label="Last 30 Days" onClick={() => setTimeRange('30d')} />
            <TimeRangeButton active={timeRange === 'all'} label="All Time" onClick={() => setTimeRange('all')} />
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 pt-6 sm:px-6">
        {error ? <InlineAsyncState title="Could not refresh history" message={error} onRetry={retry} /> : null}

        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <MetricCard
            title="Average Band"
            value={stats.avgScore.toFixed(1)}
            trend={averageTrend}
            trendValue={formatTrend(stats.avgScore, (stats.speakingPrev + stats.writingPrev) / 2)}
            icon={TrendingUp}
          />
          <MetricCard
            title="Tests Completed"
            value={String(stats.totalTests)}
            trend="stable"
            trendValue={`${filteredHistory.length} in range`}
            icon={Calendar}
          />
          <MetricCard
            title="Active Skills"
            value={`${(stats.speakingAvg > 0 ? 1 : 0) + (stats.writingAvg > 0 ? 1 : 0)}/2`}
            trend="stable"
            trendValue="Speaking + Writing"
            icon={Sparkles}
          />
        </section>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-6">
            <article className="surface-card rounded-3xl p-6 sm:p-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">Score Trends</h2>
                  <p className="text-sm text-slate-600">Track your band score movement over time.</p>
                </div>

                <div className="flex gap-2">
                  <FilterPill active={chartMetric === 'avg'} label="Average" onClick={() => setChartMetric('avg')} />
                  <FilterPill active={chartMetric === 'speaking'} label="Speaking" onClick={() => setChartMetric('speaking')} />
                  <FilterPill active={chartMetric === 'writing'} label="Writing" onClick={() => setChartMetric('writing')} />
                </div>
              </div>

              <div className="h-[320px] w-full">
                {filteredChartData.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
                    No chart data available for this range.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={filteredChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="historyScoreGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                          <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} domain={[0, 9]} ticks={[0, 3, 6, 9]} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #e2e8f0',
                          boxShadow: '0 10px 28px -20px rgba(15,23,42,0.45)',
                        }}
                        labelStyle={{ color: '#0f172a', fontWeight: 600 }}
                      />
                      <Area
                        type="monotone"
                        dataKey={chartMetric}
                        stroke="#2563eb"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#historyScoreGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </article>

            <article className="surface-card rounded-3xl p-6 sm:p-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">Recent Activity</h2>
                  <p className="text-sm text-slate-600">Open any attempt to view detailed feedback.</p>
                </div>

                <div className="flex gap-2">
                  <FilterPill active={skillFilter === 'all'} label="All" onClick={() => setSkillFilter('all')} />
                  <FilterPill active={skillFilter === 'speaking'} label="Speaking" onClick={() => setSkillFilter('speaking')} />
                  <FilterPill active={skillFilter === 'writing'} label="Writing" onClick={() => setSkillFilter('writing')} />
                </div>
              </div>

              <div className="space-y-3">
                {filteredHistory.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-600">
                    No attempts found for this filter.
                  </div>
                ) : (
                  filteredHistory.slice(0, 20).map((item) => <HistoryItemRow key={item.id} item={item} />)
                )}
              </div>
            </article>
          </div>

          <aside className="space-y-6">
            <article className="surface-card rounded-3xl p-6">
              <h3 className="text-lg font-semibold tracking-tight text-slate-900">Skill Breakdown</h3>
              <p className="mt-1 text-sm text-slate-600">Your current averages by module.</p>

              <div className="mt-5 space-y-5">
                <SkillBar label="Speaking" score={stats.speakingAvg} previous={stats.speakingPrev} />
                <SkillBar label="Writing" score={stats.writingAvg} previous={stats.writingPrev} />
              </div>
            </article>

            <article className="surface-card relative overflow-hidden rounded-3xl border-blue-100 p-6">
              <div className="pointer-events-none absolute -right-16 -top-12 h-36 w-36 rounded-full bg-blue-200/30 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-12 -left-10 h-32 w-32 rounded-full bg-cyan-200/25 blur-2xl" />

              <div className="relative z-10">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.11em] text-blue-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Coach Insights
                </div>

                <div className="space-y-3">
                  <p className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-700">
                    Speaking trend: <span className="font-semibold">{speakingTrend === 'up' ? 'improving' : speakingTrend === 'down' ? 'dropping' : 'steady'}</span>. Keep short daily speaking drills for consistency.
                  </p>
                  <p className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-700">
                    Writing trend: <span className="font-semibold">{writingTrend === 'up' ? 'improving' : writingTrend === 'down' ? 'dropping' : 'steady'}</span>. Focus on structure and coherence in Task 2.
                  </p>
                </div>
              </div>
            </article>
          </aside>
        </section>
      </main>
    </div>
  )
}


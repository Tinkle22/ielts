"use client"

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Mic,
  MessageCircle,
  Clock,
  Brain,
  Bookmark,
  ChevronRight,
  Sparkles,
  Play,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { CtaButton } from '@/components/ui/CtaButton'
import { SPEAKING_TIPS, TipCategory } from '@/lib/speakingTipsData'
import { cn } from '@/lib/utils'

const CATEGORIES: (TipCategory | 'All')[] = [
  'All',
  'Fluency',
  'Pronunciation',
  'Vocabulary',
  'Grammar',
  'Coherence',
  'Confidence',
]

const CATEGORY_COLORS: Record<TipCategory, string> = {
  Fluency: 'bg-blue-50 text-blue-800 border-blue-200',
  Pronunciation: 'bg-violet-50 text-violet-800 border-violet-200',
  Vocabulary: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Grammar: 'bg-amber-50 text-amber-800 border-amber-200',
  Coherence: 'bg-rose-50 text-rose-800 border-rose-200',
  Confidence: 'bg-cyan-50 text-cyan-800 border-cyan-200',
}

const ICON_MAP = {
  mic: Mic,
  message: MessageCircle,
  clock: Clock,
  brain: Brain,
}

export default function SpeakingTipsPage() {
  const [selectedCategory, setSelectedCategory] = useState<TipCategory | 'All'>('All')
  const [savedTips, setSavedTips] = useState<Set<string>>(new Set())

  const tipOfTheDay = useMemo(() => {
    const now = new Date()
    const start = new Date(now.getFullYear(), 0, 0)
    const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86400000)
    const index = dayOfYear % SPEAKING_TIPS.length
    return SPEAKING_TIPS[index]
  }, [])

  const filteredTips = useMemo(() => {
    if (selectedCategory === 'All') return SPEAKING_TIPS
    return SPEAKING_TIPS.filter((tip) => tip.category === selectedCategory)
  }, [selectedCategory])

  const toggleSaveTip = (id: string) => {
    const next = new Set(savedTips)
    if (next.has(id)) {
      next.delete(id)
    } else {
      next.add(id)
    }
    setSavedTips(next)
  }

  return (
    <div className="min-h-screen bg-linear-to-b from-slate-50 to-slate-100 pb-20">
      <header className="sticky top-0 z-10 border-b border-slate-200/70 bg-white/90 px-4 pb-6 pt-12 backdrop-blur">
        <div className="mx-auto max-w-4xl">
          <div className="mb-2 flex items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
              <Sparkles className="mr-1 h-3 w-3" />
              Coach Insights
            </span>
            <span className="text-xs font-medium text-slate-500">Updated Daily</span>
          </div>
          <h1 className="mb-1 text-2xl font-bold text-slate-900">IELTS Speaking Tips</h1>
          <p className="text-sm text-slate-600">Practical advice you can apply immediately to improve your band score.</p>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-6">
        <section>
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            <h2 className="text-lg font-bold text-slate-900">Tip of the Day</h2>
          </div>

          <Card className="relative overflow-hidden border-none bg-linear-to-br from-slate-900 via-blue-900 to-indigo-900 text-white shadow-2xl">
            <div className="absolute right-0 top-0 p-3 opacity-20">
              <Brain className="h-32 w-32 translate-x-8 -translate-y-8 rotate-12" />
            </div>

            <div className="relative z-10">
              <span className="mb-4 inline-block rounded-full border border-white/20 bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                {tipOfTheDay.category}
              </span>

              <p className="mb-6 text-xl font-medium leading-relaxed text-slate-50 md:text-2xl">&ldquo;{tipOfTheDay.tip}&rdquo;</p>

              {tipOfTheDay.example ? (
                <div className="mb-6 rounded-xl border border-white/20 bg-white/10 p-4">
                  <p className="mb-1 text-xs font-bold uppercase tracking-wider text-blue-100">Example</p>
                  <p className="text-base italic text-white">&ldquo;{tipOfTheDay.example}&rdquo;</p>
                </div>
              ) : null}

              <button className="inline-flex items-center rounded-lg bg-white/15 px-3 py-2 text-sm font-semibold text-blue-50 transition hover:bg-white/25">
                <span className="mr-2 rounded-full bg-white/25 p-1.5">
                  <Play className="h-3 w-3 fill-current" />
                </span>
                Try this in your next practice
              </button>
            </div>
          </Card>
        </section>

        <section className="sticky top-[130px] z-10 -mx-4 border-b border-slate-200/70 bg-white/90 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-none md:bg-transparent md:p-0">
          <div className="no-scrollbar flex snap-x gap-2 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  'snap-start rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap transition-all',
                  selectedCategory === cat
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTips.map((tip) => {
            const Icon = ICON_MAP[tip.iconType]
            const isSaved = savedTips.has(tip.id)

            return (
              <Card key={tip.id} className="flex h-full flex-col border-slate-200 bg-white">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <span className={cn('rounded-md border px-2.5 py-1 text-xs font-bold', CATEGORY_COLORS[tip.category])}>
                    {tip.category}
                  </span>
                  <button
                    onClick={() => toggleSaveTip(tip.id)}
                    className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-blue-600"
                  >
                    <Bookmark className={cn('h-5 w-5', isSaved && 'fill-blue-600 text-blue-600')} />
                  </button>
                </div>

                <div className="flex-1">
                  <div className="mb-3 flex gap-3">
                    <div className="mt-0.5 shrink-0 rounded-full border border-slate-200 bg-slate-50 p-2">
                      <Icon className="h-4 w-4 text-slate-600" />
                    </div>
                    <p className="font-medium leading-relaxed text-slate-800">{tip.tip}</p>
                  </div>

                  {tip.example ? (
                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <details className="group/details">
                        <summary className="flex cursor-pointer list-none items-center text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:text-blue-700">
                          <span className="mr-1">View Example</span>
                          <ChevronRight className="h-3 w-3 transition-transform group-open/details:rotate-90" />
                        </summary>
                        <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm italic text-slate-700">
                          &ldquo;{tip.example}&rdquo;
                        </p>
                      </details>
                    </div>
                  ) : null}
                </div>
              </Card>
            )
          })}
        </section>

        <section className="surface-card mt-12 rounded-3xl border border-slate-200 bg-white py-10 text-center">
          <div className="mx-auto max-w-md px-4">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-blue-200 bg-blue-50">
              <Mic className="h-8 w-8 text-blue-600" />
            </div>
            <h2 className="mb-3 text-xl font-bold text-slate-900">Ready to practice?</h2>
            <p className="mb-8 text-slate-600">
              Apply these tips in a real-time speaking simulation with our AI examiner.
            </p>
            <Link href="/dashboard/speaking" className="inline-flex w-full sm:w-auto">
              <CtaButton showArrow className="w-full sm:w-auto">Practice Speaking Now</CtaButton>
            </Link>
          </div>
        </section>
      </main>
    </div>
  )
}

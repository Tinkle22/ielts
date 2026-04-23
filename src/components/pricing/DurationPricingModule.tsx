"use client"

import { useMemo, useState } from 'react'
import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'
import {
  calculateDayPricing,
  DayPricingBreakdown,
  MAX_STUDY_DAYS,
  MIN_STUDY_DAYS,
} from '@/lib/dayPricing'
import { PricingSummaryCard } from '@/components/pricing/PricingSummaryCard'

type DurationPricingModuleProps = {
  isLoading?: boolean
  statusMessage?: string | null
  onContinue: (selectedDays: number, pricing: DayPricingBreakdown) => void
}

const milestones = [
  { day: 3, label: 'Quick Prep' },
  { day: 7, label: 'Most Popular' },
  { day: 14, label: 'Best Value' },
  { day: 30, label: 'Max Savings' },
]

export function DurationPricingModule({ isLoading, statusMessage, onContinue }: DurationPricingModuleProps) {
  const [selectedDays, setSelectedDays] = useState(14)

  const pricing = useMemo(() => calculateDayPricing(selectedDays), [selectedDays])
  const sliderProgress = ((selectedDays - MIN_STUDY_DAYS) / (MAX_STUDY_DAYS - MIN_STUDY_DAYS)) * 100

  return (
    <section className="mx-auto max-w-4xl rounded-3xl border border-blue-100 bg-white p-5 shadow-[0_16px_45px_-30px_rgba(37,99,235,0.45)] sm:p-7">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Choose your study duration</h2>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">Pay only for the days you need.</p>
      </div>

      <div className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-5 sm:px-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Selected Access</p>
          <p className="text-3xl font-bold tracking-tight text-blue-700">{selectedDays} days</p>
        </div>

        <input
          id="study-duration"
          type="range"
          min={MIN_STUDY_DAYS}
          max={MAX_STUDY_DAYS}
          step={1}
          value={selectedDays}
          onChange={(event) => setSelectedDays(Number(event.target.value))}
          className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200"
          style={{
            background: `linear-gradient(90deg, #2563eb ${sliderProgress}%, #e2e8f0 ${sliderProgress}%)`,
          }}
          aria-label="Select number of study days"
        />

        <div className="mt-5 grid grid-cols-4 gap-2">
          {milestones.map((milestone) => {
            const isReached = selectedDays >= milestone.day
            return (
              <div
                key={milestone.day}
                className={`rounded-xl border px-2 py-2 text-center text-[11px] font-semibold sm:text-xs ${
                  isReached
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-500'
                }`}
              >
                <p>{milestone.day} days</p>
                <p className="mt-0.5 truncate">{milestone.label}</p>
              </div>
            )
          })}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
        <PricingSummaryCard pricing={pricing} />

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => onContinue(selectedDays, pricing)}
            disabled={Boolean(isLoading)}
            className="inline-flex h-12 min-w-[220px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            Continue to Payment
          </button>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
            <p className="mb-1 inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              One-time payment
            </p>
            <p>No auto-renewal. Access expires automatically after your selected days.</p>
          </div>
          {statusMessage ? <p className="text-sm font-medium text-blue-700">{statusMessage}</p> : null}
        </div>
      </div>
    </section>
  )
}


"use client"

import { DayPricingBreakdown, formatUsd } from '@/lib/dayPricing'

type PricingSummaryCardProps = {
  pricing: DayPricingBreakdown
}

export function PricingSummaryCard({ pricing }: PricingSummaryCardProps) {
  return (
    <article className="rounded-2xl border border-blue-100 bg-gradient-to-b from-white to-blue-50/40 p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-700">Live Pricing Summary</p>
          <h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{pricing.selectedDays} days</h3>
        </div>
        <div className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          Save {pricing.discountPercentage}%
        </div>
      </div>

      <div className="space-y-2.5 text-sm">
        <div className="flex items-center justify-between text-slate-600">
          <span>Base price</span>
          <span className="font-semibold text-slate-900">{formatUsd(pricing.basePrice)}</span>
        </div>
        <div className="flex items-center justify-between text-slate-600">
          <span>Discount</span>
          <span className="font-semibold text-blue-700">{pricing.discountPercentage}%</span>
        </div>
        <div className="flex items-center justify-between text-slate-600">
          <span>You save</span>
          <span className="font-semibold text-emerald-700">{formatUsd(pricing.discountAmount)}</span>
        </div>
      </div>

      <div className="my-4 h-px bg-slate-200" />

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">Total</span>
          <span className="text-2xl font-bold tracking-tight text-slate-900">{formatUsd(pricing.finalPrice)}</span>
        </div>
        <p className="text-sm text-slate-600">
          Effective daily price: <span className="font-semibold text-blue-700">{formatUsd(pricing.effectiveDailyPrice)}/day</span>
        </p>
      </div>
    </article>
  )
}


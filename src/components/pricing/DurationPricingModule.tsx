"use client"

import { useMemo, useState } from 'react'
import { ArrowRight, CheckCircle2, CreditCard, Loader2, Smartphone } from 'lucide-react'
import {
  calculateDayPricing,
  DayPricingBreakdown,
  MAX_STUDY_DAYS,
  MIN_STUDY_DAYS,
} from '@/lib/dayPricing'
import { PricingSummaryCard } from '@/components/pricing/PricingSummaryCard'

export type CheckoutPaymentMethod = 'mobile_money' | 'card'

export type CheckoutCustomerDetails = {
  fullName: string
  email: string
  phone: string
  address: string
  city: string
  postalCode: string
  country: string
}

export type CheckoutFormDetails = {
  paymentMethod: CheckoutPaymentMethod
  customer: CheckoutCustomerDetails
}

type DurationPricingModuleProps = {
  isLoading?: boolean
  statusMessage?: string | null
  initialCustomer?: Partial<CheckoutCustomerDetails>
  onContinue: (selectedDays: number, pricing: DayPricingBreakdown, details: CheckoutFormDetails) => void
}

const milestones = [
  { day: 3, label: 'Quick Prep' },
  { day: 7, label: 'Most Popular' },
  { day: 14, label: 'Best Value' },
  { day: 30, label: 'Max Savings' },
]

const buildInitialCustomer = (initialCustomer?: Partial<CheckoutCustomerDetails>): CheckoutCustomerDetails => ({
  fullName: initialCustomer?.fullName ?? '',
  email: initialCustomer?.email ?? '',
  phone: initialCustomer?.phone ?? '',
  address: initialCustomer?.address ?? '',
  city: initialCustomer?.city ?? '',
  postalCode: initialCustomer?.postalCode ?? '',
  country: initialCustomer?.country ?? 'ZM',
})

export function DurationPricingModule({
  isLoading,
  statusMessage,
  initialCustomer,
  onContinue,
}: DurationPricingModuleProps) {
  const [selectedDays, setSelectedDays] = useState(14)
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>('mobile_money')
  const [customer, setCustomer] = useState<CheckoutCustomerDetails>(() => buildInitialCustomer(initialCustomer))
  const [validationMessage, setValidationMessage] = useState<string | null>(null)

  const pricing = useMemo(() => calculateDayPricing(selectedDays), [selectedDays])
  const sliderProgress = ((selectedDays - MIN_STUDY_DAYS) / (MAX_STUDY_DAYS - MIN_STUDY_DAYS)) * 100

  const updateCustomer = (field: keyof CheckoutCustomerDetails, value: string) => {
    setValidationMessage(null)
    setCustomer((current) => ({ ...current, [field]: value }))
  }

  const validateForm = () => {
    if (!customer.phone.trim()) {
      return 'Enter the phone number that Lipila should charge.'
    }

    if (paymentMethod === 'card') {
      if (!customer.fullName.trim()) return 'Enter the cardholder name.'
      if (!customer.email.trim()) return 'Enter the email address for card checkout.'
      if (!customer.address.trim()) return 'Enter the billing address for card checkout.'
      if (!customer.city.trim()) return 'Enter the billing city for card checkout.'
      if (!customer.postalCode.trim()) return 'Enter the postal code for card checkout.'
      if (!customer.country.trim()) return 'Enter the country code, for example ZM.'
    }

    return null
  }

  const handleContinue = () => {
    const error = validateForm()
    if (error) {
      setValidationMessage(error)
      return
    }

    onContinue(selectedDays, pricing, {
      paymentMethod,
      customer: {
        fullName: customer.fullName.trim(),
        email: customer.email.trim(),
        phone: customer.phone.trim(),
        address: customer.address.trim(),
        city: customer.city.trim(),
        postalCode: customer.postalCode.trim(),
        country: customer.country.trim().toUpperCase(),
      },
    })
  }

  return (
    <section className="mx-auto max-w-4xl rounded-3xl border border-blue-100 bg-white p-5 shadow-[0_16px_45px_-30px_rgba(37,99,235,0.45)] sm:p-7">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Choose your study duration</h2>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">Pay only for the days you need.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-5 sm:px-6">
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

          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="mb-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Payment Method</p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">Choose how to pay with Lipila</h3>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('mobile_money')
                  setValidationMessage(null)
                }}
                className={`rounded-2xl border px-4 py-4 text-left transition ${
                  paymentMethod === 'mobile_money'
                    ? 'border-blue-300 bg-blue-50 shadow-sm'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200 bg-white text-blue-700">
                    <Smartphone className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">Mobile Money</p>
                    <p className="text-sm text-slate-600">Approve the charge on your phone.</p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('card')
                  setValidationMessage(null)
                }}
                className={`rounded-2xl border px-4 py-4 text-left transition ${
                  paymentMethod === 'card'
                    ? 'border-blue-300 bg-blue-50 shadow-sm'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200 bg-white text-blue-700">
                    <CreditCard className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">Card</p>
                    <p className="text-sm text-slate-600">Continue to Lipila&apos;s secure card page.</p>
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="mb-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Checkout Details</p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
                {paymentMethod === 'card' ? 'Billing details for card checkout' : 'Phone details for mobile money'}
              </h3>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Full name</span>
                <input
                  type="text"
                  value={customer.fullName}
                  onChange={(event) => updateCustomer('fullName', event.target.value)}
                  placeholder="John Doe"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Email {paymentMethod === 'card' ? '' : '(optional)'}
                </span>
                <input
                  type="email"
                  value={customer.email}
                  onChange={(event) => updateCustomer('email', event.target.value)}
                  placeholder="name@example.com"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Phone number</span>
                <input
                  type="tel"
                  value={customer.phone}
                  onChange={(event) => updateCustomer('phone', event.target.value)}
                  placeholder="26097xxxxxxx"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:bg-white"
                />
              </label>

              {paymentMethod === 'card' ? (
                <>
                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">Address</span>
                    <input
                      type="text"
                      value={customer.address}
                      onChange={(event) => updateCustomer('address', event.target.value)}
                      placeholder="Plot 123, Example Street"
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:bg-white"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">City</span>
                    <input
                      type="text"
                      value={customer.city}
                      onChange={(event) => updateCustomer('city', event.target.value)}
                      placeholder="Lusaka"
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:bg-white"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">Postal code</span>
                    <input
                      type="text"
                      value={customer.postalCode}
                      onChange={(event) => updateCustomer('postalCode', event.target.value)}
                      placeholder="10101"
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:bg-white"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">Country code</span>
                    <input
                      type="text"
                      value={customer.country}
                      onChange={(event) => updateCustomer('country', event.target.value.toUpperCase())}
                      placeholder="ZM"
                      maxLength={3}
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm uppercase text-slate-900 outline-none transition focus:border-blue-400 focus:bg-white"
                    />
                  </label>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <PricingSummaryCard pricing={pricing} />

          <button
            type="button"
            onClick={handleContinue}
            disabled={Boolean(isLoading)}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            {paymentMethod === 'card' ? 'Continue to Card Checkout' : 'Continue to Mobile Money'}
          </button>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
            <p className="mb-1 inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              One-time payment via Lipila
            </p>
            <p>
              {paymentMethod === 'card'
                ? 'You will be redirected to Lipila to enter card details securely.'
                : 'Lipila will send a charge prompt to the mobile number you provide.'}
            </p>
          </div>

          {validationMessage ? <p className="text-sm font-medium text-rose-600">{validationMessage}</p> : null}
          {statusMessage ? <p className="text-sm font-medium text-blue-700">{statusMessage}</p> : null}
        </div>
      </div>
    </section>
  )
}


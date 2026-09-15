"use client"

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  BarChart2,
  Check,
  FileText,
  Mic,
  Shield,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react'
import { CtaButton } from '@/components/ui/CtaButton'
import { useAuth } from '@/context/AuthContext'
import { createClient } from '@/lib/supabaseClient'
import { CheckoutFormDetails, DurationPricingModule } from '@/components/pricing/DurationPricingModule'
import { DayPricingBreakdown } from '@/lib/dayPricing'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { SiteFooter } from '@/components/layout/SiteFooter'

const fadeInUp = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const } },
}

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
}

function ProductPreview() {
  return (
    <div className="surface-card overflow-hidden p-0 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.28)]">
      <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
        <span className="ml-3 text-xs font-medium text-slate-500">Dashboard · Academic</span>
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Overall band</p>
          <p className="mt-2 text-5xl font-semibold tracking-tight text-slate-900">7.0</p>
          <p className="mt-1 text-sm text-slate-500">Strong progress toward Band 7.5</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
              <p className="text-xs text-slate-500">Speaking</p>
              <p className="mt-1 text-lg font-semibold">6.5</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
              <p className="text-xs text-slate-500">Writing</p>
              <p className="mt-1 text-lg font-semibold">7.0</p>
            </div>
          </div>
        </div>
        <div className="space-y-3">
          {['Fluency drill · Part 2', 'Task 2 coherence edit', 'AI tutor checkpoint'].map((item) => (
            <div key={item} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white px-3 py-3">
              <span className="h-8 w-8 rounded-lg bg-blue-50 text-center text-sm leading-8 text-blue-700">✓</span>
              <p className="text-sm font-medium text-slate-700">{item}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Home() {
  const { user, profile } = useAuth()
  const [activeAccess, setActiveAccess] = useState<{
    planId: string | null
    selectedDays: number | null
    expiryDate: string | null
  }>({ planId: null, selectedDays: null, expiryDate: null })
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!user) {
      setActiveAccess({ planId: null, selectedDays: null, expiryDate: null })
      return
    }
    const supabase = createClient()
    ;(async () => {
      try {
        const { data } = await supabase
          .from('subscriptions')
          .select('plan_id, selected_days, expiry_date, end_date')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .gt('end_date', new Date().toISOString())
          .order('end_date', { ascending: false })
          .limit(1)
          .maybeSingle()
        const active = data as
          | {
              plan_id?: string
              selected_days?: number | null
              expiry_date?: string | null
              end_date?: string | null
            }
          | null
        setActiveAccess({
          planId: active?.plan_id ?? null,
          selectedDays: typeof active?.selected_days === 'number' ? active.selected_days : null,
          expiryDate: active?.expiry_date ?? active?.end_date ?? null,
        })
      } catch {
        setActiveAccess({ planId: null, selectedDays: null, expiryDate: null })
      }
    })()
  }, [user])

  const handleContinueToPayment = (
    selectedDays: number,
    pricing: DayPricingBreakdown,
    details: CheckoutFormDetails
  ) => {
    if (!user) {
      window.location.href = '/login'
      return
    }
    void startLipilaCheckout(selectedDays, pricing, details)
  }

  const startLipilaCheckout = async (
    selectedDays: number,
    _pricing: DayPricingBreakdown,
    details: CheckoutFormDetails
  ) => {
    if (!user) return

    setCheckoutLoading(true)
    setCheckoutMessage(null)
    try {
      const res = await fetch('/api/billing/lenco', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          plan: 'oneoff',
          selectedDays,
          currency: 'USD',
          paymentMethod: details.paymentMethod,
          customer: details.customer,
          redirectUrl: `${window.location.origin}/dashboard/subscription`,
          backUrl: `${window.location.origin}/#pricing`,
        }),
      })
      const payload = (await res.json()) as {
        data?: { paymentUrl?: string; referenceId?: string; paymentMethod?: 'mobile_money' | 'card'; message?: string }
        error?: string
      }
      if (!res.ok) {
        throw new Error(payload?.error ?? 'Payment initiation failed.')
      }
      const paymentUrl = payload?.data?.paymentUrl
      if (paymentUrl) {
        window.location.href = paymentUrl
        return
      }

      const referenceId = payload?.data?.referenceId
      if (referenceId) {
        const paymentMethod = payload?.data?.paymentMethod ?? details.paymentMethod
        const params = new URLSearchParams({
          referenceId,
          paymentMethod,
        })
        window.location.href = `/dashboard/subscription?${params.toString()}`
        return
      }

      setCheckoutMessage(payload?.data?.message ?? 'Payment created. Check your subscription page for the latest status.')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment initiation failed.'
      setCheckoutMessage(message)
    } finally {
      setCheckoutLoading(false)
    }
  }

  const primaryHref = user ? '/dashboard' : '/register'
  const primaryLabel = user ? 'Go to dashboard' : 'Check my band score'

  return (
    <div className="min-h-screen text-slate-900">
      <SiteHeader transparent />

      <main>
        <section className="relative overflow-hidden px-6 pb-16 pt-14 md:pb-24 md:pt-20">
          <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <motion.div initial="hidden" animate="visible" variants={staggerContainer}>
              <motion.div
                variants={fadeInUp}
                className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-sm font-semibold text-primary"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Speaking & writing analysis
              </motion.div>
              <motion.h1
                variants={fadeInUp}
                className="mt-6 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl lg:leading-[1.05]"
              >
                Know your band
                <span className="block text-primary">before the exam.</span>
              </motion.h1>
              <motion.p variants={fadeInUp} className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
                Instant AI feedback on IELTS Speaking and Writing. See why you are stuck at 6.5 — and what to change to reach Band 7+.
              </motion.p>
              <motion.div variants={fadeInUp} className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <Link href={primaryHref}>
                  <CtaButton size="large" showArrow className="h-12 px-6">
                    {primaryLabel}
                  </CtaButton>
                </Link>
                {!user ? <p className="text-sm font-medium text-slate-500">No credit card required</p> : null}
              </motion.div>
              <motion.div variants={fadeInUp} className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                {['Official criteria', 'Instant results', 'Secure & private'].map((item) => (
                  <span key={item} className="inline-flex items-center gap-2">
                    <Shield className="h-3.5 w-3.5" />
                    {item}
                  </span>
                ))}
              </motion.div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.12, ease: [0.22, 1, 0.36, 1] as const }}
              className="hidden md:block"
            >
              <ProductPreview />
            </motion.div>
          </div>
        </section>

        <section id="how-it-works" className="border-y border-slate-200 bg-white px-6 py-20">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-700">How it works</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">Practice, submit, improve.</h2>
              <p className="mt-3 text-base text-slate-600">A simple loop designed around exam-day conditions — not a pile of forms.</p>
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                { step: '01', title: 'Choose a module', desc: 'Pick Speaking Part 1–3, a full mock, or Writing Task 2 with official-style prompts.' },
                { step: '02', title: 'Record or write', desc: 'Work in a focused study canvas with timers, examiner prompts, and a clean editor.' },
                { step: '03', title: 'Read the report', desc: 'Get band estimates, criterion scores, and annotated feedback you can act on today.' },
              ].map((item, index) => (
                <motion.article
                  key={item.step}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.08, duration: 0.25 }}
                  className="surface-card p-6"
                >
                  <p className="text-sm font-semibold text-primary">{item.step}</p>
                  <h3 className="mt-3 text-xl font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="px-6 py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl">Complete band analysis</h2>
              <p className="mt-3 text-lg text-slate-600">A score plus a roadmap — fluency, grammar, coherence, and task response.</p>
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                {
                  icon: Mic,
                  title: 'Speaking coach',
                  desc: 'Record answers and get feedback on pronunciation, fluency, and lexical resource.',
                },
                {
                  icon: FileText,
                  title: 'Writing assistant',
                  desc: 'Submit Task 2 essays and get analysis on coherence, grammar, and task response.',
                },
                {
                  icon: BarChart2,
                  title: 'Progress tracking',
                  desc: 'Watch predicted band scores move over time as you complete focused practice.',
                },
              ].map((feature, index) => (
                <motion.article
                  key={feature.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.08, duration: 0.25 }}
                  className="pressable surface-card p-7"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-primary">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-6 text-xl font-semibold text-slate-900">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{feature.desc}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 pb-20">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-slate-950 px-6 py-10 text-white sm:px-12 sm:py-16">
            <div className="grid items-center gap-12 md:grid-cols-2">
              <div>
                <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Why traditional practice is not enough</h2>
                <div className="mt-8 space-y-4">
                  {[
                    'You practice blindly without knowing your mistakes',
                    'Tutors are expensive and slow to respond',
                    'Mock tests rarely explain why you scored 6.5',
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-3">
                      <span className="mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-xs text-rose-300">?</span>
                      <p className="text-sm leading-relaxed text-slate-300">{item}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-7">
                <h3 className="flex items-center gap-2 text-lg font-semibold">
                  <Zap className="h-5 w-5 text-amber-300" />
                  The AI advantage
                </h3>
                <div className="mt-6 space-y-4">
                  {[
                    'Instant feedback in under two minutes',
                    'Unlimited practice attempts',
                    'Breakdown by official criteria',
                    'Personalized improvement tips',
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20">
                        <Check className="h-3 w-3 text-emerald-300" />
                      </span>
                      <p className="text-sm font-medium text-white">{item}</p>
                    </div>
                  ))}
                </div>
                <Link href={primaryHref} className="mt-8 block">
                  <button className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white font-semibold text-slate-900 transition hover:bg-slate-100">
                    {user ? 'Practice now' : 'Try it free'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-slate-200 bg-white px-6 py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-center text-2xl font-semibold tracking-tight text-slate-900">Trusted by students worldwide</h2>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                {
                  quote: 'I was stuck at 6.5 for months. The writing feedback showed exactly what I was missing.',
                  author: 'Sarah M.',
                  band: 'Band 7.5',
                  loc: 'UK',
                },
                {
                  quote: 'The speaking simulator feels like the real exam. I walked in much more confident.',
                  author: 'Raj P.',
                  band: 'Band 8.0',
                  loc: 'India',
                },
                {
                  quote: 'Better than my private tutor and a fraction of the price. Highly recommended.',
                  author: 'Elena K.',
                  band: 'Band 7.5',
                  loc: 'Russia',
                },
              ].map((testimonial, index) => (
                <motion.article
                  key={testimonial.author}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.08, duration: 0.25 }}
                  className="surface-card p-6"
                >
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600">“{testimonial.quote}”</p>
                  <div className="mt-6 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{testimonial.author}</p>
                      <p className="text-xs text-slate-400">{testimonial.loc}</p>
                    </div>
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">{testimonial.band}</span>
                  </div>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="px-6 py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <h2 className="text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl">Flexible one-time pricing</h2>
              <p className="mt-3 text-lg text-slate-600">No subscriptions. Choose the exact number of IELTS prep days you need.</p>
              {user && activeAccess.selectedDays && activeAccess.expiryDate ? (
                <p className="mt-3 text-sm font-medium text-primary">
                  Active access: {activeAccess.selectedDays} days (expires on {new Date(activeAccess.expiryDate).toLocaleDateString()}).
                </p>
              ) : null}
            </div>
            <DurationPricingModule
              key={`${profile?.full_name ?? ''}:${user?.email ?? ''}`}
              isLoading={checkoutLoading}
              statusMessage={checkoutMessage}
              initialCustomer={{
                fullName: profile?.full_name ?? '',
                email: user?.email ?? '',
                country: 'ZM',
              }}
              onContinue={handleContinueToPayment}
            />
          </div>
        </section>

        <SiteFooter />
      </main>
    </div>
  )
}

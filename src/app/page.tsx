/* eslint-disable @typescript-eslint/no-unused-vars */
"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { CtaButton } from '@/components/ui/CtaButton';
import { Check, Star, Mic, FileText, BarChart2, ArrowRight, Shield, Zap, Globe, LayoutDashboard, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { createClient } from '@/lib/supabaseClient';
import { CheckoutFormDetails, DurationPricingModule } from '@/components/pricing/DurationPricingModule';
import { DayPricingBreakdown } from '@/lib/dayPricing';

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6 } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

export default function Home() {
  const { user, profile, loading } = useAuth();
  const [activeAccess, setActiveAccess] = useState<{
    planId: string | null
    selectedDays: number | null
    expiryDate: string | null
  }>({ planId: null, selectedDays: null, expiryDate: null });
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);

  // Fetch current active access window for pricing context
  useEffect(() => {
    if (!user) {
      setActiveAccess({ planId: null, selectedDays: null, expiryDate: null });
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data } = await supabase
          .from('subscriptions')
          .select('plan_id, selected_days, expiry_date, end_date')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .gt('end_date', new Date().toISOString())
          .order('end_date', { ascending: false })
          .limit(1)
          .maybeSingle();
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
        });
      } catch {
        setActiveAccess({ planId: null, selectedDays: null, expiryDate: null });
      }
    })();
  }, [user]);

  const handleContinueToPayment = (
    selectedDays: number,
    pricing: DayPricingBreakdown,
    details: CheckoutFormDetails
  ) => {
    if (!user) {
      window.location.href = '/login';
      return;
    }
    void startLipilaCheckout(selectedDays, pricing, details);
  };

  const startLipilaCheckout = async (
    selectedDays: number,
    _pricing: DayPricingBreakdown,
    details: CheckoutFormDetails
  ) => {
    if (!user) return;
    
    setCheckoutLoading(true);
    setCheckoutMessage(null);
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
      });
      const payload = (await res.json()) as {
        data?: { paymentUrl?: string; referenceId?: string; paymentMethod?: 'mobile_money' | 'card'; message?: string }
        error?: string
      };
      if (!res.ok) {
        const errorMessage = payload?.error ?? 'Payment initiation failed.'
        throw new Error(errorMessage);
      }
      const paymentUrl = payload?.data?.paymentUrl;
      if (paymentUrl) {
        window.location.href = paymentUrl;
        return;
      }

      const referenceId = payload?.data?.referenceId;
      if (referenceId) {
        const paymentMethod = payload?.data?.paymentMethod ?? details.paymentMethod;
        const params = new URLSearchParams({
          referenceId,
          paymentMethod,
        });
        window.location.href = `/dashboard/subscription?${params.toString()}`;
        return;
      }

      setCheckoutMessage(payload?.data?.message ?? 'Payment created. Check your subscription page for the latest status.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment initiation failed.';
      setCheckoutMessage(message);
    } finally {
      setCheckoutLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white font-sans text-slate-900 overflow-hidden">
      {/* Navigation */}
      <motion.header 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-xl border-b border-slate-100"
      >
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white font-bold">
              IP
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-900">IELTS PREP</span>
          </div>
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-primary transition-colors">How it Works</a>
            <a href="#features" className="hover:text-primary transition-colors">Features</a>
            <a href="#pricing" className="hover:text-primary transition-colors">Pricing</a>
          </nav>
          <div className="flex items-center gap-4">
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            ) : user ? (
              <Link href="/dashboard" className="inline-flex shrink-0">
                <CtaButton size="small" className="h-10 px-5 text-sm shadow-none hover:shadow-lg transition-all shrink-0 whitespace-nowrap">
                  <LayoutDashboard className="w-4 h-4" />
                  Dashboard
                </CtaButton>
              </Link>
            ) : (
              <>
                <Link href="/login" className="hidden md:block text-sm font-medium text-slate-600 hover:text-primary transition-colors">
                  Sign In
                </Link>
                <Link href="/login">
                  <CtaButton size="small" className="h-10 px-5 text-sm shadow-none hover:shadow-lg transition-all">
                    Get Started
                  </CtaButton>
                </Link>
              </>
            )}
          </div>
        </div>
      </motion.header>

      <main>
        {/* Hero Section */}
        <section className="relative pt-32 pb-20 md:pt-40 md:pb-32 px-6 overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-250 h-150 bg-blue-50/50 rounded-full blur-3xl -z-10 opacity-60 pointer-events-none" />
          
          <div className="container mx-auto max-w-4xl text-center">
            <motion.div
              initial="hidden"
              animate="visible"
              variants={staggerContainer}
            >
              <motion.div variants={fadeInUp} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 text-primary text-sm font-semibold mb-8 border border-blue-100">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                </span>
                New: Speaking &amp; Writing Analysis
              </motion.div>
              
              <motion.h1 variants={fadeInUp} className="text-5xl md:text-7xl font-bold tracking-tight text-slate-900 mb-8 leading-[1.1]">
                Know your band <br />
                <span className="text-transparent bg-clip-text bg-linear-to-r from-blue-600 to-indigo-600">
                  before the exam.
                </span>
              </motion.h1>
              
              <motion.p variants={fadeInUp} className="text-xl text-slate-500 mb-10 max-w-2xl mx-auto leading-relaxed">
                Instant AI feedback on your IELTS Speaking and Writing. 
                Pinpoint exactly why you&apos;re stuck at Band 6.5 and how to reach Band 7+.
              </motion.p>
              
              <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row items-center justify-center gap-4">
                {user ? (
                  <Link href="/dashboard" className="w-full sm:w-auto">
                    <CtaButton fullWidth size="large" showArrow className="h-14 px-8 text-lg rounded-2xl">
                      Go to Dashboard
                    </CtaButton>
                  </Link>
                ) : (
                  <Link href="/login" className="w-full sm:w-auto">
                    <CtaButton fullWidth size="large" showArrow className="h-14 px-8 text-lg rounded-2xl">
                      Check My Band Score
                    </CtaButton>
                  </Link>
                )}
                {!user && (
                  <p className="mt-4 sm:mt-0 text-sm text-slate-400 font-medium">
                    No credit card required
                  </p>
                )}
              </motion.div>

              {/* Stats/Trust */}
              <motion.div variants={fadeInUp} className="mt-16 pt-8 border-t border-slate-100 flex flex-wrap justify-center gap-8 md:gap-16 grayscale opacity-70">
                {['Official Criteria', 'Instant Results', 'Secure & Private'].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm font-semibold text-slate-400 uppercase tracking-wider">
                    <Shield className="w-4 h-4" /> {item}
                  </div>
                ))}
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Feature Grid */}
        <section id="features" className="py-24 px-6 bg-slate-50">
          <div className="container mx-auto max-w-6xl">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Complete Band Analysis</h2>
              <p className="text-lg text-slate-500">We don&apos;t just give you a score. We give you a roadmap.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  icon: <Mic className="w-6 h-6 text-blue-600" />,
                  title: "Speaking Coach",
                  desc: "Record your answers and get instant feedback on pronunciation, fluency, and lexical resource.",
                  color: "bg-blue-100"
                },
                {
                  icon: <FileText className="w-6 h-6 text-indigo-600" />,
                  title: "Writing Assistant",
                  desc: "Submit Task 2 essays and get deep analysis on coherence, grammar, and task response.",
                  color: "bg-indigo-100"
                },
                {
                  icon: <BarChart2 className="w-6 h-6 text-violet-600" />,
                  title: "Smart Analytics",
                  desc: "Track your progress over time and see your predicted band score improve with practice.",
                  color: "bg-violet-100"
                }
              ].map((feature, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-white p-8 rounded-3xl shadow-sm hover:shadow-md transition-shadow border border-slate-100"
                >
                  <div className={`w-14 h-14 ${feature.color} rounded-2xl flex items-center justify-center mb-6`}>
                    {feature.icon}
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-3">{feature.title}</h3>
                  <p className="text-slate-500 leading-relaxed">{feature.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Comparison Section */}
        <section className="py-24 px-6 bg-white">
          <div className="container mx-auto max-w-5xl">
            <div className="bg-slate-900 rounded-[2.5rem] p-8 md:p-16 text-white overflow-hidden relative">
              <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500 rounded-full blur-[100px] opacity-20" />
              <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500 rounded-full blur-[100px] opacity-20" />
              
              <div className="relative z-10 grid md:grid-cols-2 gap-12 items-center">
                <div>
                  <h2 className="text-3xl md:text-4xl font-bold mb-6">Why traditional practice isn&apos;t enough</h2>
                  <div className="space-y-6">
                    {[
                      "You practice blindly without knowing your mistakes",
                      "Tutors are expensive ($30+/hour) and slow",
                      "Mock tests don't explain *why* you got a 6.5"
                    ].map((item, i) => (
                      <div key={i} className="flex items-start gap-4">
                        <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center shrink-0 mt-1">
                          <span className="text-red-400 text-xs">?</span>
                        </div>
                        <p className="text-slate-300 font-medium">{item}</p>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="bg-white/5 backdrop-blur-lg rounded-2xl p-8 border border-white/10">
                  <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                    <Zap className="w-5 h-5 text-yellow-400" />
                    The AI Advantage
                  </h3>
                  <div className="space-y-6">
                    {[
                      "Instant feedback (under 2 mins)",
                      "Unlimited practice attempts",
                      "Detailed breakdown by official criteria",
                      "Personalized improvement tips"
                    ].map((item, i) => (
                      <div key={i} className="flex items-start gap-4">
                        <div className="w-6 h-6 rounded-full bg-green-500/20 flex items-center justify-center shrink-0 mt-1">
                          <Check className="w-3 h-3 text-green-400" />
                        </div>
                        <p className="text-white font-medium">{item}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-8 pt-6 border-t border-white/10">
                    {user ? (
                      <Link href="/dashboard">
                        <button className="w-full py-4 bg-white text-slate-900 rounded-xl font-bold hover:bg-blue-50 transition-colors">
                          Practice Now
                        </button>
                      </Link>
                    ) : (
                      <Link href="/login">
                        <button className="w-full py-4 bg-white text-slate-900 rounded-xl font-bold hover:bg-blue-50 transition-colors">
                          Try It Free
                        </button>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Social Proof */}
        <section className="py-24 px-6 bg-slate-50 border-t border-slate-100">
          <div className="container mx-auto max-w-4xl text-center">
            <h2 className="text-2xl font-bold text-slate-900 mb-12">Trusted by students worldwide</h2>
            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  quote: "I was stuck at 6.5 for months. The writing feedback helped me understand exactly what I was missing.",
                  author: "Sarah M.",
                  band: "Band 7.5",
                  loc: "UK"
                },
                {
                  quote: "The speaking simulator feels just like the real exam. I felt so much more confident.",
                  author: "Raj P.",
                  band: "Band 8.0",
                  loc: "India"
                },
                {
                  quote: "Better than my private tutor and costs a fraction of the price. Highly recommended.",
                  author: "Elena K.",
                  band: "Band 7.5",
                  loc: "Russia"
                }
              ].map((testi, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 text-left"
                >
                  <div className="flex gap-1 mb-4">
                    {[1,2,3,4,5].map(s => <Star key={s} className="w-4 h-4 fill-yellow-400 text-yellow-400" />)}
                  </div>
                  <p className="text-slate-600 mb-6 text-sm leading-relaxed">&quot;{testi.quote}&quot;</p>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{testi.author}</div>
                      <div className="text-xs text-slate-400">{testi.loc}</div>
                    </div>
                    <div className="px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full">
                      {testi.band}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="py-24 px-6 bg-white border-t border-slate-100">
          <div className="container mx-auto max-w-6xl">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Flexible One-Time Pricing</h2>
              <p className="text-lg text-slate-500">No subscriptions. Choose the exact number of IELTS prep days you need.</p>
              {user && activeAccess.selectedDays && activeAccess.expiryDate && (
                <p className="mt-3 text-sm text-indigo-600 font-medium">
                  Active access: {activeAccess.selectedDays} days (expires on {new Date(activeAccess.expiryDate).toLocaleDateString()}).
                </p>
              )}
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



        {/* Footer */}
        <footer className="py-12 px-6 bg-white border-t border-slate-100">
          <div className="container mx-auto max-w-6xl flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-slate-900 rounded flex items-center justify-center text-white text-xs font-bold">
                IP
              </div>
              <span className="font-bold text-slate-900">IELTS PREP</span>
            </div>
            <div className="text-sm text-slate-500">
              � {new Date().getFullYear()} IELTS PREP. All rights reserved.
            </div>
            <div className="flex gap-6 text-sm text-slate-500">
              <Link href="/privacy-policy" className="hover:text-slate-900">Privacy</Link>
              <Link href="/terms-and-conditions" className="hover:text-slate-900">Terms</Link>
              <Link href="/refund-policy" className="hover:text-slate-900">Refunds</Link>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}







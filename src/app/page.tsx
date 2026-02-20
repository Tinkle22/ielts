/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react/no-unescaped-entities */
"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { CtaButton } from '@/components/ui/CtaButton';
import { Check, Star, Mic, FileText, BarChart2, ArrowRight, Shield, Zap, Globe, LayoutDashboard, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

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
  const { user, loading } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<'free' | 'standard' | 'premium' | 'oneoff'>('free');
  const [phone, setPhone] = useState('');
  const [operator, setOperator] = useState<'mtn' | 'airtel'>('mtn');
  const [country, setCountry] = useState<'zm' | 'mw'>('zm');
  const [currency, setCurrency] = useState<'USD' | 'ZMW'>('USD');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'mobile-money' | 'card'>('mobile-money');
  const [cardEmail, setCardEmail] = useState('');
  const [cardFirstName, setCardFirstName] = useState('');
  const [cardLastName, setCardLastName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiryMonth, setCardExpiryMonth] = useState('');
  const [cardExpiryYear, setCardExpiryYear] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [billingStreet, setBillingStreet] = useState('');
  const [billingCity, setBillingCity] = useState('');
  const [billingState, setBillingState] = useState('');
  const [billingPostalCode, setBillingPostalCode] = useState('');
  const [billingCountry, setBillingCountry] = useState('US');

  const plans = [
    {
      id: 'free' as const,
      name: 'Free',
      price: 0,
      priceLabel: 'Free',
      description: 'Get started with weekly practice',
      features: ['2 Speaking sessions per week', '3 Writing sessions per week', 'Basic progress tracking'],
    },
    {
      id: 'standard' as const,
      name: 'Standard',
      price: 1,
      priceLabel: '$1 / month',
      description: 'Daily practice with generous limits',
      features: ['10 Speaking sessions per day', '10 Writing sessions per day', 'Advanced tips'],
    },
    {
      id: 'premium' as const,
      name: 'Unlimited',
      price: 20,
      priceLabel: '$20 / month',
      description: 'Unlimited practice for serious prep',
      features: ['Unlimited Speaking', 'Unlimited Writing', 'Priority insights'],
    },
    {
      id: 'oneoff' as const,
      name: '3 Months',
      price: 30,
      priceLabel: '$30 one-off',
      description: 'Unlimited sessions for 3 months',
      features: ['Unlimited Speaking', 'Unlimited Writing', '3 months access'],
    },
  ];

  const startMobileCheckout = async () => {
    if (!user) return;
    if (selectedPlan === 'free') {
      setCheckoutMessage('Free plan selected. Continue in your dashboard to start practicing.');
      if (user) window.location.href = '/dashboard';
      return;
    }
    if (!phone.trim()) {
      setCheckoutMessage('Please enter a valid phone number.');
      return;
    }
    setCheckoutLoading(true);
    setCheckoutMessage(null);
    const plan = plans.find((p) => p.id === selectedPlan);
    try {
      const res = await fetch('/api/billing/lenco', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: 'mobile-money',
          plan: selectedPlan,
          amount: plan?.price ?? 5,
          currency,
          phone,
          operator,
          country,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        const message = payload?.error ?? 'Payment initiation failed.';
        throw new Error(message);
      }
      const status = payload?.data?.status ?? 'pending';
      setCheckoutMessage(
        status === 'pay-offline'
          ? 'Payment initiated. Please authorize the payment on your phone.'
          : 'Payment initiated. Please complete the authorization on your phone.'
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment initiation failed.';
      setCheckoutMessage(message);
    } finally {
      setCheckoutLoading(false);
    }
  };

  const startCardCheckout = async () => {
    if (!user) return;
    if (selectedPlan === 'free') {
      setCheckoutMessage('Free plan selected. Continue in your dashboard to start practicing.');
      if (user) window.location.href = '/dashboard';
      return;
    }
    if (!cardEmail.trim()) {
      setCheckoutMessage('Please enter a valid email address.');
      return;
    }
    if (!cardFirstName.trim() || !cardLastName.trim()) {
      setCheckoutMessage('Please enter the cardholder name.');
      return;
    }
    if (!cardNumber.trim() || !cardExpiryMonth.trim() || !cardExpiryYear.trim() || !cardCvv.trim()) {
      setCheckoutMessage('Please enter complete card details.');
      return;
    }
    if (!billingStreet.trim() || !billingCity.trim() || !billingPostalCode.trim() || !billingCountry.trim()) {
      setCheckoutMessage('Please complete the billing address.');
      return;
    }
    setCheckoutLoading(true);
    setCheckoutMessage(null);
    const plan = plans.find((p) => p.id === selectedPlan);
    try {
      const res = await fetch('/api/billing/lenco', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: 'card',
          plan: selectedPlan,
          amount: plan?.price ?? 5,
          currency,
          email: cardEmail.trim(),
          customer: {
            firstName: cardFirstName.trim(),
            lastName: cardLastName.trim(),
          },
          billing: {
            streetAddress: billingStreet.trim(),
            city: billingCity.trim(),
            state: billingState.trim(),
            postalCode: billingPostalCode.trim(),
            country: billingCountry.trim(),
          },
          card: {
            number: cardNumber.replace(/\s+/g, ''),
            expiryMonth: cardExpiryMonth.trim(),
            expiryYear: cardExpiryYear.trim(),
            cvv: cardCvv.trim(),
          },
          redirectUrl: `${window.location.origin}/#pricing`,
        }),
      });
      const payload = (await res.json()) as {
        data?: {
          status?: string
          meta?: { authorization?: { redirect?: string } }
        }
        error?: string
      };
      if (!res.ok) {
        const message = payload?.error ?? 'Payment initiation failed.';
        throw new Error(message);
      }
      const redirect = payload?.data?.meta?.authorization?.redirect;
      if (redirect) {
        window.location.href = redirect;
        return;
      }
      const status = payload?.data?.status ?? 'pending';
      setCheckoutMessage(
        status === 'successful'
          ? 'Payment successful. You can continue in your dashboard.'
          : 'Payment initiated. Complete any authorization prompts to finish.'
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment initiation failed.';
      setCheckoutMessage(message);
    } finally {
      setCheckoutLoading(false);
    }
  };

  const openPaymentWindow = () => {
    if (selectedPlan === 'free') {
      setCheckoutMessage('Free plan selected. Continue in your dashboard to start practicing.');
      if (user) window.location.href = '/dashboard';
      return;
    }
    if (user?.email && !cardEmail) {
      setCardEmail(user.email);
    }
    setCheckoutMessage(null);
    setPaymentOpen(true);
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
              <Link href="/dashboard">
                <CtaButton size="small" className="h-10 px-5 text-sm shadow-none hover:shadow-lg transition-all flex items-center gap-2">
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
          {/* Background Decor */}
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
                New: Speaking & Writing Analysis
              </motion.div>
              
              <motion.h1 variants={fadeInUp} className="text-5xl md:text-7xl font-bold tracking-tight text-slate-900 mb-8 leading-[1.1]">
                Know your band <br />
                <span className="text-transparent bg-clip-text bg-linear-to-r from-blue-600 to-indigo-600">
                  before the exam.
                </span>
              </motion.h1>
              
              <motion.p variants={fadeInUp} className="text-xl text-slate-500 mb-10 max-w-2xl mx-auto leading-relaxed">
                Instant AI feedback on your IELTS Speaking and Writing. 
                Pinpoint exactly why you're stuck at Band 6.5 and how to reach Band 7+.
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
              <p className="text-lg text-slate-500">We don't just give you a score. We give you a roadmap.</p>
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

        {/* Comparison Section (Minimalist) */}
        <section className="py-24 px-6 bg-white">
          <div className="container mx-auto max-w-5xl">
            <div className="bg-slate-900 rounded-[2.5rem] p-8 md:p-16 text-white overflow-hidden relative">
              <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500 rounded-full blur-[100px] opacity-20" />
              <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500 rounded-full blur-[100px] opacity-20" />
              
              <div className="relative z-10 grid md:grid-cols-2 gap-12 items-center">
                <div>
                  <h2 className="text-3xl md:text-4xl font-bold mb-6">Why traditional practice isn't enough</h2>
                  <div className="space-y-6">
                    {[
                      "You practice blindly without knowing your mistakes",
                      "Tutors are expensive ($30+/hour) and slow",
                      "Mock tests don't explain *why* you got a 6.5"
                    ].map((item, i) => (
                      <div key={i} className="flex items-start gap-4">
                        <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center shrink-0 mt-1">
                          <span className="text-red-400 text-xs">✕</span>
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
                  <p className="text-slate-600 mb-6 text-sm leading-relaxed">"{testi.quote}"</p>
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

        <section id="pricing" className="py-24 px-6 bg-white border-t border-slate-100">
          <div className="container mx-auto max-w-6xl">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Simple Pricing</h2>
              <p className="text-lg text-slate-500">Start free or unlock more sessions anytime.</p>
            </div>
            <div className="grid md:grid-cols-4 gap-8">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-3xl border p-8 bg-white shadow-sm ${
                    selectedPlan === plan.id ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
                    {plan.id === 'free' && (
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">
                        Free
                      </span>
                    )}
                  </div>
                  <div className="text-4xl font-bold text-slate-900 mb-2">
                    {plan.priceLabel ?? `$${plan.price}`}
                  </div>
                  <p className="text-slate-500 mb-6">{plan.description}</p>
                  <ul className="space-y-3 mb-6 text-sm text-slate-600">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-blue-500 mt-0.5" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => setSelectedPlan(plan.id)}
                    className="w-full py-3 rounded-xl font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 transition"
                  >
                    Select {plan.name}
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-12 bg-slate-50 border border-slate-100 rounded-3xl p-6 md:p-8">
              <div className="flex flex-col md:flex-row md:items-center gap-6 justify-between">
                <div>
                  <h3 className="text-xl font-bold text-slate-900 mb-2">Checkout with Lenco by Broadpay</h3>
                  <p className="text-sm text-slate-500">
                    Pay with mobile money or card in a secure payment window.
                  </p>
                </div>
                {!user && !loading && (
                  <Link href="/login">
                    <CtaButton size="small" className="h-10 px-5 text-sm shadow-none">
                      Sign in to pay
                    </CtaButton>
                  </Link>
                )}
              </div>
              <div className="mt-6 flex flex-col md:flex-row md:items-center gap-4">
                <div className="text-sm text-slate-500">
                  Selected plan: <span className="font-semibold text-slate-900">{plans.find((p) => p.id === selectedPlan)?.name}</span>
                </div>
                <button
                  onClick={openPaymentWindow}
                  disabled={!user || checkoutLoading}
                  className="h-11 px-6 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 transition disabled:opacity-60"
                >
                  {checkoutLoading ? 'Starting...' : selectedPlan === 'free' ? 'Activate Free' : 'Open payment window'}
                </button>
              </div>
              {checkoutMessage && (
                <p className="mt-4 text-sm font-medium text-slate-600">{checkoutMessage}</p>
              )}
            </div>
          </div>
        </section>

        {paymentOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 px-4 py-6 overflow-y-auto">
            <div className="w-full max-w-3xl bg-white rounded-3xl p-6 md:p-8 shadow-xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <h3 className="text-2xl font-bold text-slate-900">Complete your payment</h3>
                  <p className="text-sm text-slate-500">
                    {plans.find((p) => p.id === selectedPlan)?.name} · {plans.find((p) => p.id === selectedPlan)?.priceLabel}
                  </p>
                </div>
                <button
                  onClick={() => setPaymentOpen(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setPaymentMethod('mobile-money')}
                  className={`flex-1 h-11 rounded-xl font-semibold border ${
                    paymentMethod === 'mobile-money'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Mobile Money
                </button>
                <button
                  onClick={() => setPaymentMethod('card')}
                  className={`flex-1 h-11 rounded-xl font-semibold border ${
                    paymentMethod === 'card'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Card
                </button>
              </div>
              <div className="mt-6">
                {paymentMethod === 'mobile-money' ? (
                  <div className="grid md:grid-cols-2 gap-4">
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Mobile number"
                      className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                    />
                    <select
                      value={operator}
                      onChange={(e) => setOperator(e.target.value as 'mtn' | 'airtel')}
                      className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                    >
                      <option value="mtn">MTN</option>
                      <option value="airtel">Airtel</option>
                    </select>
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value as 'zm' | 'mw')}
                      className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                    >
                      <option value="zm">Zambia</option>
                      <option value="mw">Malawi</option>
                    </select>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as 'USD' | 'ZMW')}
                      className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                    >
                      <option value="USD">USD</option>
                      <option value="ZMW">ZMW</option>
                    </select>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <input
                        value={cardFirstName}
                        onChange={(e) => setCardFirstName(e.target.value)}
                        placeholder="First name"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                      />
                      <input
                        value={cardLastName}
                        onChange={(e) => setCardLastName(e.target.value)}
                        placeholder="Last name"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                      />
                      <input
                        value={cardEmail}
                        onChange={(e) => setCardEmail(e.target.value)}
                        placeholder="Email address"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900 md:col-span-2"
                      />
                    </div>
                    <div className="grid md:grid-cols-2 gap-4">
                      <input
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="Card number"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900 md:col-span-2"
                      />
                      <input
                        value={cardExpiryMonth}
                        onChange={(e) => setCardExpiryMonth(e.target.value)}
                        placeholder="Expiry month (MM)"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                      />
                      <input
                        value={cardExpiryYear}
                        onChange={(e) => setCardExpiryYear(e.target.value)}
                        placeholder="Expiry year (YYYY)"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                      />
                      <input
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        placeholder="CVV"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                      />
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value as 'USD' | 'ZMW')}
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                      >
                        <option value="USD">USD</option>
                        <option value="ZMW">ZMW</option>
                      </select>
                    </div>
                    <div className="grid md:grid-cols-2 gap-4">
                      <input
                        value={billingStreet}
                        onChange={(e) => setBillingStreet(e.target.value)}
                        placeholder="Billing street address"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900 md:col-span-2"
                      />
                      <input
                        value={billingCity}
                        onChange={(e) => setBillingCity(e.target.value)}
                        placeholder="City"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                      />
                      <input
                        value={billingState}
                        onChange={(e) => setBillingState(e.target.value)}
                        placeholder="State / Province"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                      />
                      <input
                        value={billingPostalCode}
                        onChange={(e) => setBillingPostalCode(e.target.value)}
                        placeholder="Postal code"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                      />
                      <input
                        value={billingCountry}
                        onChange={(e) => setBillingCountry(e.target.value)}
                        placeholder="Country code (e.g. US)"
                        className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-900"
                      />
                    </div>
                  </div>
                )}
              </div>
              <div className="mt-6 flex flex-col md:flex-row md:items-center gap-4">
                <button
                  onClick={paymentMethod === 'mobile-money' ? startMobileCheckout : startCardCheckout}
                  disabled={checkoutLoading}
                  className="h-11 px-6 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 transition disabled:opacity-60"
                >
                  {checkoutLoading ? 'Starting...' : 'Pay now'}
                </button>
                <div className="text-sm text-slate-500">
                  {paymentMethod === 'mobile-money'
                    ? 'We will send a payment prompt to your phone.'
                    : 'Your card payment may require 3D Secure authorization.'}
                </div>
              </div>
              {checkoutMessage && (
                <p className="mt-4 text-sm font-medium text-slate-600">{checkoutMessage}</p>
              )}
            </div>
          </div>
        )}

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
              © {new Date().getFullYear()} IELTS PREP. All rights reserved.
            </div>
            <div className="flex gap-6 text-sm text-slate-500">
              <a href="#" className="hover:text-slate-900">Privacy</a>
              <a href="#" className="hover:text-slate-900">Terms</a>
              <a href="#" className="hover:text-slate-900">Contact</a>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}

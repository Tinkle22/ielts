/* eslint-disable @typescript-eslint/no-explicit-any */

"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { createClient } from '@/lib/supabaseClient';
import { Loader2, CreditCard, CheckCircle, AlertCircle, Clock, PenTool } from 'lucide-react';
import { PLAN_LIMITS, SubscriptionPlan } from '@/lib/subscriptionLimits';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { CtaButton } from '@/components/ui/CtaButton';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { InlineAsyncState } from '@/components/ui/InlineAsyncState';

type UsageStats = {
  speaking: { daily: number; weekly: number };
  writing: { daily: number; weekly: number };
};

type SubscriptionData = {
  subscription: any;
  usage: UsageStats;
};

const EMPTY_USAGE: UsageStats = {
  speaking: { daily: 0, weekly: 0 },
  writing: { daily: 0, weekly: 0 },
};

function SubscriptionContent() {
  const { user, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const verifyInFlightRef = useRef(false);

  const { data, isLoading, error, retry, reload } = useAsyncResource<SubscriptionData>(
    async (signal) => {
      if (!user) {
        return { subscription: null, usage: EMPTY_USAGE };
      }

      const supabase = createClient();

      const { data: sub, error: subError } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .gt('end_date', new Date().toISOString())
        .order('end_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (subError) {
        throw new Error(subError.message || 'Failed to load subscription');
      }

      if (signal.aborted) {
        throw new Error('Request cancelled.');
      }

      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      const startOfWeek = new Date(now.setDate(diff)).toISOString();

      const speakingDailyResult = await supabase
        .from('speaking_submissions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', startOfDay);

      const speakingWeeklyResult = await supabase
        .from('speaking_submissions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', startOfWeek);

      const writingDailyResult = await supabase
        .from('writing_submissions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', startOfDay);

      const writingWeeklyResult = await supabase
        .from('writing_submissions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', startOfWeek);

      const errors = [
        speakingDailyResult.error,
        speakingWeeklyResult.error,
        writingDailyResult.error,
        writingWeeklyResult.error,
      ].filter(Boolean);

      if (errors.length > 0) {
        throw new Error(errors[0]?.message || 'Failed to load usage limits');
      }

      if (signal.aborted) {
        throw new Error('Request cancelled.');
      }

      return {
        subscription: sub,
        usage: {
          speaking: {
            daily: speakingDailyResult.count || 0,
            weekly: speakingWeeklyResult.count || 0,
          },
          writing: {
            daily: writingDailyResult.count || 0,
            weekly: writingWeeklyResult.count || 0,
          },
        },
      };
    },
    {
      enabled: Boolean(user),
      watch: [user?.id],
      pageKey: 'dashboard-subscription',
      timeoutMs: 12000,
    }
  );

  const verifyPayment = useCallback(
    async (transactionToken: string) => {
      if (verifyInFlightRef.current) return;
      verifyInFlightRef.current = true;
      setVerifying(true);

      try {
        const res = await fetch('/api/billing/lenco', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'verify',
            transactionToken,
          }),
        });

        const payload = await res.json();
        const verification = payload?.data as {
          status?: string;
          normalizedStatus?: string;
          subscriptionActivated?: boolean;
        } | undefined;

        if (!res.ok) {
          setVerifyMessage({ type: 'error', text: payload.error || 'Payment verification failed.' });
        } else if (verification?.subscriptionActivated) {
          setVerifyMessage({ type: 'success', text: 'Payment successful! Your subscription is now active.' });
          await reload();
        } else {
          const providerStatus = verification?.status || verification?.normalizedStatus || 'unknown';
          setVerifyMessage({
            type: 'error',
            text: `Payment not yet confirmed by provider (status: ${providerStatus}).`,
          });
        }
      } catch (verifyError) {
        console.error('Verification failed', verifyError);
        setVerifyMessage({ type: 'error', text: 'An error occurred while verifying payment.' });
      } finally {
        verifyInFlightRef.current = false;
        setVerifying(false);
        router.replace('/dashboard/subscription');
      }
    },
    [reload, router]
  );

  const transToken = searchParams.get('TransToken') || searchParams.get('TransactionToken');

  useEffect(() => {
    if (!user || !transToken) return;
    void verifyPayment(transToken);
  }, [transToken, user, verifyPayment]);

  if (authLoading || (isLoading && !data)) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-slate-300" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <InlineAsyncState
          title="Sign in required"
          message="Please sign in to view your subscription and usage."
          onRetry={retry}
        />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <InlineAsyncState title="Could not load subscription data" message={error} onRetry={retry} />
      </div>
    );
  }

  const subscription = data?.subscription ?? null;
  const usage = data?.usage ?? EMPTY_USAGE;
  const planId = (subscription?.plan_id as SubscriptionPlan) || 'free';
  const limits = PLAN_LIMITS[planId];
  const endDate = subscription?.end_date ? new Date(subscription.end_date).toLocaleDateString() : null;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Subscription & Usage</h1>
          <p className="text-slate-500">Manage your plan and track your practice limits.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            void reload();
          }}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          Refresh
        </button>
      </header>

      {verifyMessage && (
        <div className={`p-4 rounded-xl border ${verifyMessage.type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
          <div className="flex items-center gap-2">
            {verifyMessage.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span className="font-medium">{verifyMessage.text}</span>
          </div>
        </div>
      )}

      {error ? (
        <InlineAsyncState title="Could not refresh subscription data" message={error} onRetry={retry} />
      ) : null}

      {verifying ? (
        <InlineAsyncState title="Verifying payment" isLoading />
      ) : null}

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center text-indigo-600">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 capitalize">{planId} Plan</h2>
              {subscription ? (
                <p className="text-sm text-green-600 font-medium flex items-center gap-1 mt-1">
                  <CheckCircle className="w-4 h-4" /> Active until {endDate}
                </p>
              ) : (
                <p className="text-sm text-slate-500 mt-1">You are on the free tier.</p>
              )}
            </div>
          </div>

          <div className="flex gap-3">
            {planId === 'free' ? (
              <Link href="/#pricing">
                <CtaButton>Upgrade Plan</CtaButton>
              </Link>
            ) : (
              <Link href="/#pricing">
                <button className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 transition-colors">
                  Change Plan
                </button>
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-slate-400" />
            Speaking Usage
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-slate-600">Daily Limit</span>
                <span className="font-medium text-slate-900">{usage.speaking.daily} / {limits.speaking_daily}</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${usage.speaking.daily >= limits.speaking_daily ? 'bg-red-500' : 'bg-indigo-500'}`}
                  style={{ width: `${Math.min((usage.speaking.daily / limits.speaking_daily) * 100, 100)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-slate-600">Weekly Limit</span>
                <span className="font-medium text-slate-900">{usage.speaking.weekly} / {limits.speaking_weekly}</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${usage.speaking.weekly >= limits.speaking_weekly ? 'bg-red-500' : 'bg-indigo-500'}`}
                  style={{ width: `${Math.min((usage.speaking.weekly / limits.speaking_weekly) * 100, 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
            <PenTool className="w-5 h-5 text-slate-400" />
            Writing Usage
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-slate-600">Daily Limit</span>
                <span className="font-medium text-slate-900">{usage.writing.daily} / {limits.writing_daily}</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${usage.writing.daily >= limits.writing_daily ? 'bg-red-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min((usage.writing.daily / limits.writing_daily) * 100, 100)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-slate-600">Weekly Limit</span>
                <span className="font-medium text-slate-900">{usage.writing.weekly} / {limits.writing_weekly}</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${usage.writing.weekly >= limits.writing_weekly ? 'bg-red-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min((usage.writing.weekly / limits.writing_weekly) * 100, 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {planId === 'free' && (
        <div className="bg-gradient-to-br from-indigo-600 to-violet-600 rounded-2xl p-6 text-white shadow-lg">
          <h3 className="text-xl font-bold mb-2">Upgrade to Unlock Unlimited Practice</h3>
          <p className="text-indigo-100 mb-6 max-w-xl">
            Get unlimited speaking and writing evaluations, priority feedback, and advanced insights to boost your band score faster.
          </p>
          <Link href="/#pricing">
            <button className="bg-white text-indigo-600 px-6 py-3 rounded-xl font-bold hover:bg-indigo-50 transition-colors">
              View Plans
            </button>
          </Link>
        </div>
      )}
    </div>
  );
}

export default function SubscriptionPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="w-8 h-8 animate-spin text-slate-300" />
        </div>
      }
    >
      <SubscriptionContent />
    </Suspense>
  );
}

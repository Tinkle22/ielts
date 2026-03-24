/* eslint-disable @typescript-eslint/no-explicit-any */

"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { createClient } from '@/lib/supabaseClient';
import {
  Loader2, CreditCard, CheckCircle, AlertCircle, Clock,
  PenTool, XCircle, AlertTriangle, ArrowRightLeft,
} from 'lucide-react';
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

// ── Cancel Confirmation Dialog ────────────────────────────────────────────────
function CancelDialog({
  endDate,
  onConfirm,
  onClose,
  loading,
}: {
  endDate: string;
  onConfirm: () => void;
  onClose: () => void;
  loading: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4">
      <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md">
        <div className="flex items-start gap-4 mb-4">
          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-lg">Cancel subscription?</h3>
            <p className="text-slate-500 text-sm mt-1">
              Your subscription will remain <span className="font-semibold text-slate-700">fully active</span> until{' '}
              <span className="font-semibold text-slate-700">{endDate}</span>. After that, you&apos;ll revert to
              the free plan — no further charges will be made.
            </p>
          </div>
        </div>
        <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-xs text-amber-800 mb-6">
          You keep full access to all features until your billing period ends.
        </div>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            Keep Subscription
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl bg-red-600 text-white font-medium hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
            {loading ? 'Cancelling…' : 'Cancel Subscription'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main subscription content ─────────────────────────────────────────────────
function SubscriptionContent() {
  const { user, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const verifyInFlightRef = useRef(false);

  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelling, setCancelling] = useState(false);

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

      if (subError) throw new Error(subError.message || 'Failed to load subscription');
      if (signal.aborted) throw new Error('Request cancelled.');

      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      const startOfWeek = new Date(now.setDate(diff)).toISOString();

      const [speakingDailyResult, speakingWeeklyResult, writingDailyResult, writingWeeklyResult] =
        await Promise.all([
          supabase.from('speaking_submissions').select('*', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', startOfDay),
          supabase.from('speaking_submissions').select('*', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', startOfWeek),
          supabase.from('writing_submissions').select('*', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', startOfDay),
          supabase.from('writing_submissions').select('*', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', startOfWeek),
        ]);

      const errs = [speakingDailyResult.error, speakingWeeklyResult.error, writingDailyResult.error, writingWeeklyResult.error].filter(Boolean);
      if (errs.length > 0) throw new Error(errs[0]?.message || 'Failed to load usage');
      if (signal.aborted) throw new Error('Request cancelled.');

      return {
        subscription: sub,
        usage: {
          speaking: { daily: speakingDailyResult.count || 0, weekly: speakingWeeklyResult.count || 0 },
          writing:  { daily: writingDailyResult.count  || 0, weekly: writingWeeklyResult.count  || 0 },
        },
      };
    },
    { enabled: Boolean(user), watch: [user?.id], pageKey: 'dashboard-subscription', timeoutMs: 12000 }
  );

  // ── Verify payment (post-checkout redirect) ───────────────────────────────
  const verifyPayment = useCallback(
    async (transactionToken: string) => {
      if (verifyInFlightRef.current) return;
      verifyInFlightRef.current = true;
      setVerifying(true);

      try {
        const res = await fetch('/api/billing/lenco', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'verify', transactionToken }),
        });

        const payload = await res.json();
        const verification = payload?.data as { status?: string; normalizedStatus?: string; subscriptionActivated?: boolean } | undefined;

        if (!res.ok) {
          setVerifyMessage({ type: 'error', text: payload.error || 'Payment verification failed.' });
        } else if (verification?.subscriptionActivated) {
          setVerifyMessage({ type: 'success', text: 'Payment confirmed! Your subscription is now active.' });
          await reload();
        } else {
          const providerStatus = verification?.status || verification?.normalizedStatus || 'unknown';
          setVerifyMessage({ type: 'error', text: `Payment not yet confirmed by provider (status: ${providerStatus}).` });
        }
      } catch (err) {
        console.error('Verification failed', err);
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

  // ── Cancel subscription ───────────────────────────────────────────────────
  const handleCancelConfirm = async () => {
    setCancelling(true);
    try {
      const res = await fetch('/api/billing/lenco', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      });
      const payload = await res.json();

      if (!res.ok) {
        setVerifyMessage({ type: 'error', text: payload.error || 'Failed to cancel subscription.' });
      } else if (payload?.data?.alreadyCancelled) {
        setVerifyMessage({ type: 'warning', text: 'Your subscription is already scheduled to cancel at period end.' });
      } else {
        const dateStr = payload?.data?.endDate
          ? new Date(payload.data.endDate).toLocaleDateString()
          : 'the end of your billing period';
        setVerifyMessage({
          type: 'success',
          text: `Cancellation confirmed. You keep full access until ${dateStr}. No further charges will be made.`,
        });
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      }
    } catch {
      setVerifyMessage({ type: 'error', text: 'An error occurred. Please try again.' });
    } finally {
      setCancelling(false);
      setShowCancelDialog(false);
    }
  };

  // ── Render states ─────────────────────────────────────────────────────────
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
        <InlineAsyncState title="Sign in required" message="Please sign in to view your subscription." onRetry={retry} />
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

  const subscription   = data?.subscription ?? null;
  const usage          = data?.usage ?? EMPTY_USAGE;
  const planId         = (subscription?.plan_id as SubscriptionPlan) || 'free';
  const limits         = PLAN_LIMITS[planId];
  const endDate        = subscription?.end_date ? new Date(subscription.end_date).toLocaleDateString() : null;
  const isCancelled    = !!subscription?.cancel_at_period_end;
  const isPaid         = planId !== 'free';

  const alertColors = {
    success: 'bg-green-50 border-green-200 text-green-700',
    error:   'bg-red-50 border-red-200 text-red-700',
    warning: 'bg-amber-50 border-amber-200 text-amber-800',
  };
  const alertIcons = {
    success: <CheckCircle className="w-5 h-5" />,
    error:   <AlertCircle className="w-5 h-5" />,
    warning: <AlertTriangle className="w-5 h-5" />,
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      {/* Cancel dialog */}
      {showCancelDialog && endDate && (
        <CancelDialog
          endDate={endDate}
          onConfirm={handleCancelConfirm}
          onClose={() => setShowCancelDialog(false)}
          loading={cancelling}
        />
      )}

      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Subscription &amp; Usage</h1>
          <p className="text-slate-500">Manage your plan and track your practice limits.</p>
        </div>
        <button
          type="button"
          onClick={() => void reload()}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          Refresh
        </button>
      </header>

      {/* Status banner */}
      {verifyMessage && (
        <div className={`p-4 rounded-xl border ${alertColors[verifyMessage.type]}`}>
          <div className="flex items-center gap-2">
            {alertIcons[verifyMessage.type]}
            <span className="font-medium">{verifyMessage.text}</span>
          </div>
        </div>
      )}

      {error && (
        <InlineAsyncState title="Could not refresh subscription data" message={error} onRetry={retry} />
      )}

      {verifying && <InlineAsyncState title="Verifying payment…" isLoading />}

      {/* Plan card */}
      <div className={`bg-white rounded-2xl border p-6 shadow-sm ${isCancelled ? 'border-amber-200' : 'border-slate-200'}`}>
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isCancelled ? 'bg-amber-50 text-amber-600' : 'bg-indigo-50 text-indigo-600'}`}>
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 capitalize">{planId} Plan</h2>
              {subscription ? (
                <div className="mt-1 space-y-0.5">
                  {isCancelled ? (
                    <p className="text-sm text-amber-600 font-medium flex items-center gap-1">
                      <XCircle className="w-4 h-4" />
                      Cancels at period end · Access until {endDate}
                    </p>
                  ) : (
                    <p className="text-sm text-green-600 font-medium flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" />
                      Active until {endDate}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-500 mt-1">You are on the free tier.</p>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-3 items-center">
            {planId === 'free' ? (
              <Link href="/#pricing">
                <CtaButton>Upgrade Plan</CtaButton>
              </Link>
            ) : (
              <>
                {/* Change plan — links to pricing but passes current plan so it can be highlighted */}
                {!isCancelled && (
                  <Link href="/#pricing">
                    <button className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 transition-colors text-sm">
                      <ArrowRightLeft className="w-4 h-4" />
                      Change Plan
                    </button>
                  </Link>
                )}

                {/* Cancel — only shown when not yet cancelled */}
                {isPaid && !isCancelled && (
                  <button
                    onClick={() => setShowCancelDialog(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 text-red-600 font-medium hover:bg-red-50 transition-colors text-sm"
                  >
                    <XCircle className="w-4 h-4" />
                    Cancel
                  </button>
                )}

                {/* Resubscribe CTA when cancelled */}
                {isCancelled && (
                  <Link href="/#pricing">
                    <button className="flex items-center gap-2 px-4 py-2 rounded-xl border border-indigo-200 text-indigo-600 font-medium hover:bg-indigo-50 transition-colors text-sm">
                      <CheckCircle className="w-4 h-4" />
                      Resubscribe
                    </button>
                  </Link>
                )}
              </>
            )}
          </div>
        </div>

        {/* Cancelled notice */}
        {isCancelled && (
          <div className="mt-4 pt-4 border-t border-amber-100 text-sm text-amber-700 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>
              Your subscription is cancelled and will not renew. You keep all{' '}
              <span className="font-semibold">{planId}</span> plan features until{' '}
              <span className="font-semibold">{endDate}</span>.
            </span>
          </div>
        )}
      </div>

      {/* Usage cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-slate-400" />
            Speaking Usage
          </h3>
          <div className="space-y-4">
            {[
              { label: 'Daily Limit', used: usage.speaking.daily, max: limits.speaking_daily },
              { label: 'Weekly Limit', used: usage.speaking.weekly, max: limits.speaking_weekly },
            ].map(({ label, used, max }) => (
              <div key={label}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-600">{label}</span>
                  <span className="font-medium text-slate-900">{used} / {max}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${used >= max ? 'bg-red-500' : 'bg-indigo-500'}`}
                    style={{ width: `${Math.min((used / max) * 100, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
            <PenTool className="w-5 h-5 text-slate-400" />
            Writing Usage
          </h3>
          <div className="space-y-4">
            {[
              { label: 'Daily Limit', used: usage.writing.daily, max: limits.writing_daily },
              { label: 'Weekly Limit', used: usage.writing.weekly, max: limits.writing_weekly },
            ].map(({ label, used, max }) => (
              <div key={label}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-600">{label}</span>
                  <span className="font-medium text-slate-900">{used} / {max}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${used >= max ? 'bg-red-500' : 'bg-emerald-500'}`}
                    style={{ width: `${Math.min((used / max) * 100, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Upsell banner for free users */}
      {planId === 'free' && (
        <div className="bg-gradient-to-br from-indigo-600 to-violet-600 rounded-2xl p-6 text-white shadow-lg">
          <h3 className="text-xl font-bold mb-2">Upgrade to Unlock Unlimited Practice</h3>
          <p className="text-indigo-100 mb-6 max-w-xl">
            Get unlimited speaking and writing evaluations, priority feedback, and advanced insights.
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

"use client";

import { useCallback } from "react";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { InlineAsyncState } from "@/components/ui/InlineAsyncState";

type IncomeResponse = {
  metrics: {
    lifetimeRevenue: number;
    revenue30d: number;
    thisMonthRevenue: number;
    activeMrr: number;
    activeSubscribers: number;
  };
  monthly: Array<{ month: string; revenue: number; count: number }>;
  recentTransactions: Array<{
    id: string;
    email: string | null;
    plan_id: string;
    status: string;
    amount: number | null;
    currency: string | null;
    created_at: string;
  }>;
};

const money = (value: number | null | undefined, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

export default function AdminIncomePage() {
  const fetchIncome = useCallback(async (signal: AbortSignal): Promise<IncomeResponse> => {
    const res = await fetch("/api/admin/income?months=6", { signal, cache: "no-store" });
    const payload = (await res.json().catch(() => null)) as IncomeResponse | { error?: string } | null;
    if (!res.ok) {
      throw new Error((payload as { error?: string } | null)?.error ?? "Failed to load income analytics.");
    }
    return payload as IncomeResponse;
  }, []);

  const { data, error, isLoading, retry } = useAsyncResource(fetchIncome, {
    enabled: true,
    watch: [],
    timeoutMs: 12000,
    pageKey: "admin-income",
  });

  if (isLoading && !data) {
    return <InlineAsyncState isLoading />;
  }

  if (error) {
    return <InlineAsyncState title="Could not load income analytics" message={error} onRetry={retry} />;
  }

  const metrics = data?.metrics ?? {
    lifetimeRevenue: 0,
    revenue30d: 0,
    thisMonthRevenue: 0,
    activeMrr: 0,
    activeSubscribers: 0,
  };

  const monthly = data?.monthly ?? [];
  const maxMonthlyRevenue = monthly.reduce((max, item) => Math.max(max, item.revenue), 0);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-100 rounded-2xl p-4">
        <h1 className="text-xl font-bold text-slate-900">Income Monitoring</h1>
        <p className="text-sm text-slate-500 mt-1">Track recurring revenue health and recent subscription income.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-100 rounded-xl p-4">
          <div className="text-sm text-slate-500">Lifetime Revenue</div>
          <div className="text-2xl font-bold text-slate-900">{money(metrics.lifetimeRevenue)}</div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-4">
          <div className="text-sm text-slate-500">Revenue (30d)</div>
          <div className="text-2xl font-bold text-slate-900">{money(metrics.revenue30d)}</div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-4">
          <div className="text-sm text-slate-500">Revenue (This Month)</div>
          <div className="text-2xl font-bold text-slate-900">{money(metrics.thisMonthRevenue)}</div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-4">
          <div className="text-sm text-slate-500">Estimated Active MRR</div>
          <div className="text-2xl font-bold text-slate-900">{money(metrics.activeMrr)}</div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-4">
          <div className="text-sm text-slate-500">Active Subscribers</div>
          <div className="text-2xl font-bold text-slate-900">{metrics.activeSubscribers}</div>
        </div>
      </div>

      <div className="bg-white border border-slate-100 rounded-2xl p-4">
        <h2 className="font-semibold text-slate-900 mb-3">Revenue Trend (last 6 months)</h2>
        <div className="space-y-2">
          {monthly.map((item) => {
            const width = maxMonthlyRevenue > 0 ? Math.max((item.revenue / maxMonthlyRevenue) * 100, 4) : 0;
            return (
              <div key={item.month} className="space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>{item.month}</span>
                  <span>{money(item.revenue)} - {item.count} payments</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${width}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white border border-slate-100 rounded-2xl p-4">
        <h2 className="font-semibold text-slate-900 mb-3">Recent Income Records</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-600 border-b border-slate-100">
                <th className="py-2">Date</th>
                <th className="py-2">Subscriber</th>
                <th className="py-2">Plan</th>
                <th className="py-2">Status</th>
                <th className="py-2">Amount</th>
              </tr>
            </thead>
            <tbody>
              {(data?.recentTransactions ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">No income records yet.</td>
                </tr>
              ) : (
                (data?.recentTransactions ?? []).map((item) => (
                  <tr key={item.id} className="border-b border-slate-50">
                    <td className="py-2">{new Date(item.created_at).toLocaleString()}</td>
                    <td className="py-2">{item.email ?? "Unknown"}</td>
                    <td className="py-2 capitalize">{item.plan_id}</td>
                    <td className="py-2 capitalize">{item.status}</td>
                    <td className="py-2">{money(item.amount, item.currency ?? "USD")}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

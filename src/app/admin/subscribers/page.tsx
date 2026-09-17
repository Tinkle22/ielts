"use client";

import { useCallback, useState } from "react";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { InlineAsyncState } from "@/components/ui/InlineAsyncState";

type Subscriber = {
  id: string;
  user_id: string;
  email: string | null;
  plan_id: string;
  status: string;
  amount: number | null;
  currency: string | null;
  start_date: string | null;
  end_date: string | null;
  cancel_at_period_end?: boolean | null;
  recurring_enabled?: boolean | null;
  recurring_status?: string | null;
  next_billing_date?: string | null;
  created_at: string;
};

type SubscribersResponse = {
  items: Subscriber[];
  page: number;
  pageSize: number;
  total: number;
  summary: {
    activePaidSubscribers: number;
    mrr: number;
    revenue30d: number;
    lifetimeRevenue: number;
  };
};

const money = (value: number | null | undefined, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

export default function AdminSubscribersPage() {
  const [q, setQ] = useState("");
  const [plan, setPlan] = useState("");
  const [status, setStatus] = useState("");
  const [recurring, setRecurring] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [giftEmail, setGiftEmail] = useState("");
  const [giftDays, setGiftDays] = useState("7");
  const [giftPlan, setGiftPlan] = useState("oneoff");
  const [giftNote, setGiftNote] = useState("");
  const [gifting, setGifting] = useState(false);
  const [giftMessage, setGiftMessage] = useState<string | null>(null);

  const fetchSubscribers = useCallback(async (signal: AbortSignal): Promise<SubscribersResponse> => {
    const params = new URLSearchParams({
      q,
      plan,
      status,
      recurring,
      page: String(page),
      pageSize: String(pageSize),
    });

    const res = await fetch(`/api/admin/subscribers?${params.toString()}`, { signal, cache: "no-store" });
    const payload = (await res.json().catch(() => null)) as SubscribersResponse | { error?: string } | null;
    if (!res.ok) {
      throw new Error((payload as { error?: string } | null)?.error ?? "Failed to load subscribers.");
    }

    return {
      items: (payload as SubscribersResponse).items ?? [],
      page: (payload as SubscribersResponse).page ?? 1,
      pageSize: (payload as SubscribersResponse).pageSize ?? pageSize,
      total: (payload as SubscribersResponse).total ?? 0,
      summary: (payload as SubscribersResponse).summary ?? {
        activePaidSubscribers: 0,
        mrr: 0,
        revenue30d: 0,
        lifetimeRevenue: 0,
      },
    };
  }, [page, pageSize, plan, q, recurring, status]);

  const { data, error, isLoading, retry, reload } = useAsyncResource(fetchSubscribers, {
    enabled: true,
    watch: [q, plan, status, recurring, page, pageSize],
    pageKey: "admin-subscribers",
    timeoutMs: 12000,
  });

  const items = data?.items ?? [];
  const summary = data?.summary;
  const total = data?.total ?? 0;
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);

  const runAction = async (subscriptionId: string, action: "cancel_at_period_end" | "reactivate" | "expire_now") => {
    setBusyId(subscriptionId);
    try {
      const res = await fetch(`/api/admin/subscribers/${subscriptionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        throw new Error(payload?.error ?? "Failed to update subscriber.");
      }
      await reload();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Failed to update subscriber.");
    } finally {
      setBusyId(null);
    }
  };

  const giftSubscription = async () => {
    setGiftMessage(null);
    const days = Number.parseInt(giftDays, 10);
    if (!giftEmail.trim()) {
      setGiftMessage("Enter the recipient email.");
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      setGiftMessage("Days must be between 1 and 30.");
      return;
    }

    setGifting(true);
    try {
      const res = await fetch("/api/admin/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: giftEmail.trim(),
          days,
          plan_id: giftPlan,
          note: giftNote.trim() || undefined,
        }),
      });
      const payload = (await res.json().catch(() => null)) as { error?: string; subscription?: { end_date?: string } } | null;
      if (!res.ok) {
        throw new Error(payload?.error ?? "Failed to gift subscription.");
      }
      const ends = payload?.subscription?.end_date
        ? new Date(payload.subscription.end_date).toLocaleDateString()
        : null;
      setGiftMessage(ends ? `Gifted ${days} day(s). Access until ${ends}.` : `Gifted ${days} day(s).`);
      setGiftNote("");
      setQ(giftEmail.trim());
      setPage(1);
      await reload();
    } catch (e) {
      setGiftMessage(e instanceof Error ? e.message : "Failed to gift subscription.");
    } finally {
      setGifting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-100 rounded-2xl p-4">
        <h1 className="text-xl font-bold text-slate-900">Subscribers</h1>
        <p className="text-sm text-slate-500 mt-1">Manage paid plans, recurring state, and churn risk from one place.</p>
      </div>

      <div className="bg-white border border-slate-100 rounded-2xl p-4 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Gift subscription</h2>
          <p className="text-sm text-slate-500 mt-1">
            Grant complimentary access (1–30 days). Any existing active plan for that user is expired first.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            value={giftEmail}
            onChange={(e) => setGiftEmail(e.target.value)}
            placeholder="Recipient email"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 md:col-span-2"
          />
          <input
            type="number"
            min={1}
            max={30}
            value={giftDays}
            onChange={(e) => setGiftDays(e.target.value)}
            placeholder="Days"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          />
          <select
            value={giftPlan}
            onChange={(e) => setGiftPlan(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          >
            <option value="oneoff">One-off (premium limits)</option>
            <option value="premium">Premium</option>
            <option value="standard">Standard</option>
          </select>
        </div>
        <div className="flex flex-col md:flex-row gap-2">
          <input
            value={giftNote}
            onChange={(e) => setGiftNote(e.target.value)}
            placeholder="Optional note (promo, support, etc.)"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 flex-1"
          />
          <button
            type="button"
            disabled={gifting}
            onClick={() => void giftSubscription()}
            className="px-4 h-10 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
          >
            {gifting ? "Gifting…" : "Gift access"}
          </button>
        </div>
        {giftMessage ? (
          <p className={`text-sm ${giftMessage.startsWith("Gifted") ? "text-emerald-700" : "text-red-600"}`}>
            {giftMessage}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-100 rounded-xl p-4">
          <div className="text-sm text-slate-500">Active Paid Subscribers</div>
          <div className="text-2xl font-bold text-slate-900">{summary?.activePaidSubscribers ?? 0}</div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-4">
          <div className="text-sm text-slate-500">Estimated MRR</div>
          <div className="text-2xl font-bold text-slate-900">{money(summary?.mrr)}</div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-4">
          <div className="text-sm text-slate-500">Revenue (30d)</div>
          <div className="text-2xl font-bold text-slate-900">{money(summary?.revenue30d)}</div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-4">
          <div className="text-sm text-slate-500">Lifetime Revenue</div>
          <div className="text-2xl font-bold text-slate-900">{money(summary?.lifetimeRevenue)}</div>
        </div>
      </div>

      <div className="bg-white border border-slate-100 rounded-2xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-2">
          <input
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Search by email"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          />
          <select
            value={plan}
            onChange={(e) => {
              setPage(1);
              setPlan(e.target.value);
            }}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          >
            <option value="">All plans</option>
            <option value="standard">Standard</option>
            <option value="premium">Premium</option>
            <option value="oneoff">One-off</option>
            <option value="free">Free</option>
          </select>
          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="expired">Expired</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            value={recurring}
            onChange={(e) => {
              setPage(1);
              setRecurring(e.target.value);
            }}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          >
            <option value="">Any billing mode</option>
            <option value="true">Recurring</option>
            <option value="false">Non-recurring</option>
          </select>
          <select
            value={pageSize}
            onChange={(e) => {
              setPage(1);
              setPageSize(Number.parseInt(e.target.value, 10));
            }}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>

        {isLoading && !data ? <InlineAsyncState isLoading /> : null}
        {error ? <InlineAsyncState title="Could not load subscribers" message={error} onRetry={retry} /> : null}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-600 border-b border-slate-100">
                <th className="py-2">Subscriber</th>
                <th className="py-2">Plan</th>
                <th className="py-2">Status</th>
                <th className="py-2">Amount</th>
                <th className="py-2">Next Billing</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No subscribers found.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isBusy = busyId === item.id;
                  const isActive = item.status === "active";
                  return (
                    <tr key={item.id} className="border-b border-slate-50 align-top">
                      <td className="py-2">
                        <div className="font-medium text-slate-900">{item.email ?? item.user_id}</div>
                        <div className="text-xs text-slate-500">Started {item.start_date ? new Date(item.start_date).toLocaleDateString() : "-"}</div>
                      </td>
                      <td className="py-2 capitalize">{item.plan_id}</td>
                      <td className="py-2">
                        <span className={`px-2 py-1 rounded-md text-xs font-semibold ${
                          item.status === "active"
                            ? "bg-emerald-100 text-emerald-700"
                            : item.status === "pending"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-100 text-slate-700"
                        }`}>
                          {item.status}
                        </span>
                        {item.cancel_at_period_end ? (
                          <div className="text-xs text-amber-700 mt-1">Cancels at period end</div>
                        ) : null}
                      </td>
                      <td className="py-2">{money(item.amount, item.currency ?? "USD")}</td>
                      <td className="py-2 text-slate-700">
                        {item.next_billing_date ? new Date(item.next_billing_date).toLocaleDateString() : "-"}
                      </td>
                      <td className="py-2">
                        <div className="flex items-center justify-end gap-2">
                          {isActive && !item.cancel_at_period_end ? (
                            <button
                              disabled={isBusy}
                              onClick={() => runAction(item.id, "cancel_at_period_end")}
                              className="px-3 h-8 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 text-xs font-semibold hover:bg-amber-100 disabled:opacity-50"
                            >
                              Cancel End
                            </button>
                          ) : null}
                          {item.cancel_at_period_end ? (
                            <button
                              disabled={isBusy}
                              onClick={() => runAction(item.id, "reactivate")}
                              className="px-3 h-8 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-50"
                            >
                              Reactivate
                            </button>
                          ) : null}
                          {isActive ? (
                            <button
                              disabled={isBusy}
                              onClick={() => runAction(item.id, "expire_now")}
                              className="px-3 h-8 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 disabled:opacity-50"
                            >
                              Expire Now
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500">Page {page} of {totalPages} - {total} total</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(Math.max(page - 1, 1))}
              disabled={page <= 1}
              className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Prev
            </button>
            <button
              onClick={() => setPage(Math.min(page + 1, totalPages))}
              disabled={page >= totalPages}
              className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

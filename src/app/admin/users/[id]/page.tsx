/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function AdminUserManagePage() {
  const params = useParams();
  const router = useRouter();
  const userId = params?.id as string;
  const [profile, setProfile] = useState<any>(null);
  const [stats, setStats] = useState<{ writing_submissions: number; speaking_submissions: number }>({
    writing_submissions: 0,
    speaking_submissions: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [giftDays, setGiftDays] = useState("7");
  const [giftPlan, setGiftPlan] = useState("oneoff");
  const [giftNote, setGiftNote] = useState("");
  const [gifting, setGifting] = useState(false);
  const [giftMessage, setGiftMessage] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const res = await fetch(`/api/admin/users/${userId}`);
    const data = await res.json();
    if (res.ok) {
      setProfile(data.profile);
      setStats(data.stats);
      setError(null);
    } else {
      setError(data.error || "Failed to load user");
    }
    setLoading(false);
  };

  useEffect(() => {
    if (userId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const update = async (payload: any) => {
    setSaving(true);
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const d = await res.json();
      setError(d.error || "Update failed");
    } else {
      await load();
    }
    setSaving(false);
  };

  const deleteUser = async () => {
    if (!confirm("Are you sure you want to completely DELETE this user? This cannot be undone.")) return;
    
    setSaving(true);
    const res = await fetch(`/api/admin/users/${userId}?permanent=true`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const d = await res.json();
      setError(d.error || "Delete failed");
    } else {
      router.push("/admin/users");
    }
    setSaving(false);
  };

  const disableAccount = async () => {
    setSaving(true);
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const d = await res.json();
      setError(d.error || "Delete failed");
    } else {
      await load();
    }
    setSaving(false);
  };

  const giftSubscription = async () => {
    setGiftMessage(null);
    const days = Number.parseInt(giftDays, 10);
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
          user_id: userId,
          days,
          plan_id: giftPlan,
          note: giftNote.trim() || undefined,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        subscription?: { end_date?: string };
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error ?? "Failed to gift subscription.");
      }
      const ends = payload?.subscription?.end_date
        ? new Date(payload.subscription.end_date).toLocaleDateString()
        : null;
      setGiftMessage(ends ? `Gifted ${days} day(s). Access until ${ends}.` : `Gifted ${days} day(s).`);
      setGiftNote("");
    } catch (e) {
      setGiftMessage(e instanceof Error ? e.message : "Failed to gift subscription.");
    } finally {
      setGifting(false);
    }
  };

  if (loading) {
    return <div className="bg-white border border-slate-100 rounded-2xl p-4">Loading...</div>;
  }

  if (!profile) {
    return <div className="bg-white border border-slate-100 rounded-2xl p-4">User not found</div>;
  }

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-4 space-y-4">
      <button
        onClick={() => router.push("/admin/users")}
        className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
      >
        Back
      </button>

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-bold text-slate-900">{profile.email}</h2>
        <div className="text-sm text-slate-600">
          Joined: {new Date(profile.created_at).toLocaleString()}
        </div>
        <div className="text-sm">
          Role:{" "}
          <span className={`px-2 py-1 rounded-md text-xs font-semibold ${
            profile.role === 'admin' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'
          }`}>{profile.role}</span>
        </div>
        <div className="text-sm">Target Band: {profile.target_band || '-'}</div>
        <div className="text-sm">Disabled: {String(profile.disabled ?? false)}</div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3 border border-slate-100 rounded-xl">
          <h3 className="font-semibold mb-2">Role</h3>
          <div className="flex gap-2">
            <button
              disabled={saving}
              onClick={() => update({ role: 'admin' })}
              className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Promote to Admin
            </button>
            <button
              disabled={saving}
              onClick={() => update({ role: 'user' })}
              className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Demote to User
            </button>
          </div>
        </div>

        <div className="p-3 border border-slate-100 rounded-xl">
          <h3 className="font-semibold mb-2">Target Band</h3>
          <div className="flex gap-2">
            <button
              disabled={saving}
              onClick={() => update({ target_band: '6.5' })}
              className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Set to 6.5
            </button>
            <button
              disabled={saving}
              onClick={() => update({ target_band: null })}
              className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="p-3 border border-slate-100 rounded-xl">
          <h3 className="font-semibold mb-2">Account Status</h3>
          <div className="flex gap-2">
            <button
              disabled={saving}
              onClick={() => update({ disabled: false })}
              className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Enable
            </button>
            <button
              disabled={saving}
              onClick={disableAccount}
              className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Disable
            </button>
            <button
              disabled={saving}
              onClick={deleteUser}
              className="px-3 h-9 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              Delete
            </button>
          </div>
        </div>
      </div>

      <div className="p-3 border border-slate-100 rounded-xl space-y-3">
        <div>
          <h3 className="font-semibold mb-1">Gift subscription</h3>
          <p className="text-sm text-slate-500">Complimentary access for 1–30 days. Replaces any active plan.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="number"
            min={1}
            max={30}
            value={giftDays}
            onChange={(e) => setGiftDays(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 w-28"
            aria-label="Gift days"
          />
          <select
            value={giftPlan}
            onChange={(e) => setGiftPlan(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          >
            <option value="oneoff">One-off (premium limits)</option>
            <option value="premium">Premium</option>
            <option value="standard">Standard</option>
          </select>
          <input
            value={giftNote}
            onChange={(e) => setGiftNote(e.target.value)}
            placeholder="Optional note"
            className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 flex-1"
          />
          <button
            type="button"
            disabled={gifting || saving}
            onClick={() => void giftSubscription()}
            className="px-3 h-9 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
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

      <div className="p-3 border border-slate-100 rounded-xl">
        <h3 className="font-semibold mb-2">Activity</h3>
        <div className="text-sm text-slate-600">
          Writing submissions: {stats.writing_submissions} • Speaking submissions: {stats.speaking_submissions}
        </div>
      </div>
    </div>
  );
}


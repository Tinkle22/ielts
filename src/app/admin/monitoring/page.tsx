/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabaseClient";

function groupByDay(items: { created_at: string }[]) {
  const map = new Map<string, number>();
  items.forEach((i) => {
    const d = new Date(i.created_at);
    const key = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString();
    map.set(key, (map.get(key) ?? 0) + 1);
  });
  const arr = Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return arr.slice(-7);
}

export default function AdminMonitoringPage() {
  const supabase = createClient();
  const [totals, setTotals] = useState({ users: 0, writing: 0, speaking: 0 });
  const [writingByDay, setWritingByDay] = useState<[string, number][]>([]);
  const [speakingByDay, setSpeakingByDay] = useState<[string, number][]>([]);

  useEffect(() => {
    const load = async () => {
      // Users total from API to get exact count
      const resUsers = await fetch("/api/admin/users?pageSize=1");
      const usersData = await resUsers.json();
      const users = usersData.total || 0;

      // Recent submissions
      const { data: w } = await supabase
        .from("writing_submissions")
        .select("id,created_at")
        .gte("created_at", new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString());
      const { data: s } = await supabase
        .from("speaking_submissions")
        .select("id,created_at")
        .gte("created_at", new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString());

      setTotals({
        users,
        writing: (w || []).length,
        speaking: (s || []).length,
      });
      setWritingByDay(groupByDay(w || []));
      setSpeakingByDay(groupByDay(s || []));
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-4 space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Monitoring</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl border border-slate-100">
          <div className="text-slate-500 text-sm">Total Users</div>
          <div className="text-2xl font-bold">{totals.users}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-100">
          <div className="text-slate-500 text-sm">Writing Submissions (30d)</div>
          <div className="text-2xl font-bold">{totals.writing}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-100">
          <div className="text-slate-500 text-sm">Speaking Submissions (30d)</div>
          <div className="text-2xl font-bold">{totals.speaking}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-4 rounded-xl border border-slate-100">
          <div className="font-semibold mb-2">Writing per Day (last 7)</div>
          <ul className="space-y-1 text-sm">
            {writingByDay.map(([day, count]) => (
              <li key={day} className="flex justify-between">
                <span className="text-slate-600">{new Date(day).toLocaleDateString()}</span>
                <span className="font-semibold text-slate-900">{count}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-4 rounded-xl border border-slate-100">
          <div className="font-semibold mb-2">Speaking per Day (last 7)</div>
          <ul className="space-y-1 text-sm">
            {speakingByDay.map(([day, count]) => (
              <li key={day} className="flex justify-between">
                <span className="text-slate-600">{new Date(day).toLocaleDateString()}</span>
                <span className="font-semibold text-slate-900">{count}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}


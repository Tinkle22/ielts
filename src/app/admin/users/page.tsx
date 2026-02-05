/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type UserItem = {
  id: string;
  email: string;
  target_band: string | null;
  role: "user" | "admin";
  created_at: string;
};

export default function AdminUsersPage() {
  const [items, setItems] = useState<UserItem[]>([]);
  const [q, setQ] = useState("");
  const [role, setRole] = useState<string>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams({
      q,
      role,
      page: String(page),
      pageSize: String(pageSize),
    });
    const res = await fetch(`/api/admin/users?${params.toString()}`);
    const data = await res.json();
    setItems(data.items || []);
    setTotal(data.total || 0);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, role, page, pageSize]);

  const exportEmails = async () => {
    setExporting(true);
    try {
      const res = await fetch('/api/admin/users/export', { method: 'GET' });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        const message = (payload as { error?: string } | null)?.error ?? 'Export failed';
        throw new Error(message);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `emails-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const totalPages = Math.max(Math.ceil(total / pageSize), 1);

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-4">
      <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between mb-4">
        <h1 className="text-xl font-bold text-slate-900">Users</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={exportEmails}
            disabled={exporting}
            className="px-3 h-10 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 transition disabled:opacity-60"
          >
            {exporting ? 'Exporting…' : 'Export emails'}
          </button>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search email"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          >
            <option value="">All roles</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(parseInt(e.target.value, 10))}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-600 border-b border-slate-100">
              <th className="py-2">Email</th>
              <th className="py-2">Role</th>
              <th className="py-2">Target Band</th>
              <th className="py-2">Joined</th>
              <th className="py-2"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  No users found
                </td>
              </tr>
            ) : (
              items.map((u) => (
                <tr key={u.id} className="border-b border-slate-50">
                  <td className="py-2">{u.email}</td>
                  <td className="py-2">
                    <span className={`px-2 py-1 rounded-md text-xs font-semibold ${
                      u.role === 'admin' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2">{u.target_band || '-'}</td>
                  <td className="py-2">
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-2 text-right">
                    <Link
                      href={`/admin/users/${u.id}`}
                      className="px-3 h-9 inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition"
                    >
                      Manage
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between mt-4">
        <span className="text-xs text-slate-500">
          Page {page} of {totalPages} • {total} total
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage(Math.max(page - 1, 1))}
            className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            Prev
          </button>
          <button
            onClick={() => setPage(Math.min(page + 1, totalPages))}
            className="px-3 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

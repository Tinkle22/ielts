"use client";

import { useEffect, useState } from "react";

type AuditLogItem = {
  id: string;
  actor_id: string;
  actor_email?: string;
  action: string;
  target_id: string | null;
  metadata: unknown;
  created_at: string;
};

export default function AdminAuditPage() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    try {
        const res = await fetch(`/api/admin/audit?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to fetch");
        const data = await res.json();
        setItems(data.items || []);
        setTotal(data.total || 0);
    } catch (e) {
        console.error(e);
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize]);

  const totalPages = Math.max(Math.ceil(total / pageSize), 1);

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-4">
      <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between mb-4">
        <h1 className="text-xl font-bold text-slate-900">Audit Logs</h1>
        <div className="flex items-center gap-2">
            <span className="text-sm text-slate-500">
                Total: {total}
            </span>
            <select
                value={pageSize}
                onChange={(e) => {
                    setPageSize(parseInt(e.target.value, 10));
                    setPage(1);
                }}
                className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
            >
                <option value="20">20 per page</option>
                <option value="50">50 per page</option>
                <option value="100">100 per page</option>
            </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-600">
          <thead className="bg-slate-50 text-slate-900 font-semibold border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 rounded-tl-xl">Time</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target ID</th>
              <th className="px-4 py-3 rounded-tr-xl">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                  No audit logs found.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 transition">
                  <td className="px-4 py-3 whitespace-nowrap">
                    {new Date(item.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {item.actor_email || item.actor_id}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {item.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {item.target_id || '-'}
                  </td>
                  <td className="px-4 py-3">
                    {item.metadata ? (
                        <details className="cursor-pointer">
                            <summary className="text-xs text-slate-500 hover:text-slate-700">View Details</summary>
                            <pre className="mt-2 p-2 bg-slate-100 rounded text-xs overflow-auto max-w-xs">
                                {JSON.stringify(item.metadata, null, 2)}
                            </pre>
                        </details>
                    ) : '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between mt-4">
        <button
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page === 1 || loading}
          className="px-4 h-10 rounded-xl border border-slate-200 text-slate-600 font-semibold disabled:opacity-50 hover:bg-slate-50 transition"
        >
          Previous
        </button>
        <span className="text-sm font-medium text-slate-600">
          Page {page} of {totalPages}
        </span>
        <button
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          disabled={page === totalPages || loading}
          className="px-4 h-10 rounded-xl border border-slate-200 text-slate-600 font-semibold disabled:opacity-50 hover:bg-slate-50 transition"
        >
          Next
        </button>
      </div>
    </div>
  );
}

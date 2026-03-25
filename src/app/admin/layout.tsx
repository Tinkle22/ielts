import Link from "next/link";
import { ReactNode } from "react";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="px-6 pt-6 pb-4 bg-white border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-white font-bold text-xl">
              IP
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-900">Admin Portal</span>
          </div>
          <Link
            href="/dashboard"
            className="px-4 h-10 inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition"
          >
            Back to Dashboard
          </Link>
        </div>
      </header>
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4 px-4 sm:px-6 py-6">
        <aside className="bg-white border border-slate-100 rounded-2xl p-4 h-fit">
          <nav className="space-y-2">
            <Link href="/admin/users" className="block px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-800">
              Users
            </Link>
            <Link href="/admin/subscribers" className="block px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-800">
              Subscribers
            </Link>
            <Link href="/admin/income" className="block px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-800">
              Income
            </Link>
            <Link href="/admin/monitoring" className="block px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-800">
              Monitoring
            </Link>
            <Link href="/admin/audit" className="block px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-800">
              Audit
            </Link>
            <Link href="/admin/messages" className="block px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-800">
              Messages
            </Link>
            <Link href="/admin/notifications" className="block px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-800">
              Notifications
            </Link>
            <Link href="/admin/questions" className="block px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-800">
              Questions
            </Link>
          </nav>
        </aside>
        <main>{children}</main>
      </div>
    </div>
  );
}

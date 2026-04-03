import type { Metadata } from 'next'
import Link from 'next/link'
import { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'Admin',
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white px-6 pb-4 pt-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-xl font-bold text-white">
              IP
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">Admin Portal</span>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Back to Dashboard
          </Link>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-6 sm:px-6 md:grid-cols-[220px_1fr]">
        <aside className="h-fit rounded-2xl border border-slate-100 bg-white p-4">
          <nav className="space-y-2">
            <Link href="/admin/users" className="block rounded-xl px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50">
              Users
            </Link>
            <Link href="/admin/subscribers" className="block rounded-xl px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50">
              Subscribers
            </Link>
            <Link href="/admin/income" className="block rounded-xl px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50">
              Income
            </Link>
            <Link href="/admin/monitoring" className="block rounded-xl px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50">
              Monitoring
            </Link>
            <Link href="/admin/audit" className="block rounded-xl px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50">
              Audit
            </Link>
            <Link href="/admin/messages" className="block rounded-xl px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50">
              Messages
            </Link>
            <Link href="/admin/notifications" className="block rounded-xl px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50">
              Notifications
            </Link>
            <Link href="/admin/questions" className="block rounded-xl px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50">
              Questions
            </Link>
          </nav>
        </aside>
        <main>{children}</main>
      </div>
    </div>
  )
}

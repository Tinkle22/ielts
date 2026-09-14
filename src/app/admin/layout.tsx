import type { Metadata } from 'next'
import Link from 'next/link'
import { BrandMark } from '@/components/brand/BrandMark'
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
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 px-6 py-4 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark href="/admin" showWordmark={false} />
            <span className="text-lg font-semibold tracking-tight text-slate-900">Admin portal</span>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Back to dashboard
          </Link>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-6 sm:px-6 md:grid-cols-[220px_1fr]">
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-3">
          <nav className="space-y-1">
            {[
              ['/admin/users', 'Users'],
              ['/admin/subscribers', 'Subscribers'],
              ['/admin/income', 'Income'],
              ['/admin/monitoring', 'Monitoring'],
              ['/admin/audit', 'Audit'],
              ['/admin/messages', 'Messages'],
              ['/admin/notifications', 'Notifications'],
              ['/admin/questions', 'Questions'],
            ].map(([href, label]) => (
              <Link key={href} href={href} className="block rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50">
                {label}
              </Link>
            ))}
          </nav>
        </aside>
        <main>{children}</main>
      </div>
    </div>
  )
}

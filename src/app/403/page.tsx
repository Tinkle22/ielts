"use client"

import Link from 'next/link'
import { BrandMark } from '@/components/brand/BrandMark'

export default function ForbiddenPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="animate-fade-in-up w-full max-w-lg space-y-6 text-center">
        <BrandMark className="justify-center" />
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Access denied</h1>
        <p className="text-slate-600">
          You don&apos;t have permission to view this page. If you believe this is an error, contact support.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex h-12 items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover"
          >
            Back to dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 px-5 font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  )
}

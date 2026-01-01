/* eslint-disable @typescript-eslint/no-unused-vars */
"use client";

import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <main className="min-h-screen bg-white flex items-center justify-center p-6">
      <div className="w-full max-w-lg text-center space-y-6">
        <div className="inline-flex items-center gap-2">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-white font-bold text-xl">
            IP
          </div>
          <span className="font-bold text-2xl tracking-tight text-slate-900">IELTS PREP</span>
        </div>
        <h1 className="text-3xl font-bold text-slate-900">Access Denied</h1>
        <p className="text-slate-600">
          You don’t have permission to view this page. If you believe this is an
          error, contact support.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="px-5 h-12 inline-flex items-center justify-center rounded-2xl bg-primary text-white font-semibold hover:opacity-90 transition"
          >
            Back to Dashboard
          </Link>
          <Link
            href="/"
            className="px-5 h-12 inline-flex items-center justify-center rounded-2xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition"
          >
            Go Home
          </Link>
        </div>
      </div>
    </main>
  );
}


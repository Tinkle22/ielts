"use client"

import Link from 'next/link'
import { BrandMark } from '@/components/brand/BrandMark'
import { SiteFooter } from '@/components/layout/SiteFooter'

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden overflow-hidden bg-slate-950 px-10 py-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-16 top-20 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />
          <div className="absolute right-[-4rem] bottom-10 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />
        </div>
        <BrandMark href="/" tone="light" className="relative" />
        <div className="relative mt-auto max-w-md pb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-200">IELTS practice</p>
          <h2 className="mt-4 text-4xl font-semibold tracking-tight">Know your band before exam day.</h2>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            Instant speaking and writing feedback against official criteria — calm, structured, and built for daily practice.
          </p>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col bg-white">
        <div className="flex items-center justify-between px-6 py-5 lg:hidden">
          <BrandMark />
          <Link href="/" className="text-sm font-medium text-slate-500 hover:text-slate-900">
            Home
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
          <div className="animate-fade-in-up">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{subtitle}</p>
            <div className="mt-8">{children}</div>
            {footer ? <div className="mt-8">{footer}</div> : null}
          </div>
        </div>
        <div className="lg:hidden">
          <SiteFooter />
        </div>
      </div>
    </div>
  )
}

"use client"

import React, { useState } from 'react'
import Link from 'next/link'
import { LayoutDashboard, Loader2, Menu, X } from 'lucide-react'
import { BrandMark } from '@/components/brand/BrandMark'
import { CtaButton } from '@/components/ui/CtaButton'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

const marketingLinks = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#features', label: 'Features' },
  { href: '/#pricing', label: 'Pricing' },
]

export function SiteHeader({ transparent = false }: { transparent?: boolean }) {
  const { user, loading } = useAuth()
  const [open, setOpen] = useState(false)

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl',
        transparent && 'shadow-[0_1px_0_rgba(15,23,42,0.04)]'
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <BrandMark />

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex" aria-label="Primary">
          {marketingLinks.map((link) => (
            <a key={link.href} href={link.href} className="hover:text-slate-900">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          ) : user ? (
            <Link href="/dashboard" className="hidden sm:inline-flex">
              <CtaButton size="small" className="h-10 px-4 text-sm shadow-none">
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </CtaButton>
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden text-sm font-medium text-slate-600 hover:text-slate-900 sm:inline-flex"
              >
                Sign in
              </Link>
              <Link href="/register">
                <CtaButton size="small" className="h-10 px-4 text-sm shadow-none">
                  Get started
                </CtaButton>
              </Link>
            </>
          )}

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 md:hidden"
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="animate-fade-in border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {marketingLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ))}
            {user ? (
              <Link
                href="/dashboard"
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-primary hover:bg-blue-50"
                onClick={() => setOpen(false)}
              >
                Open dashboard
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                onClick={() => setOpen(false)}
              >
                Sign in
              </Link>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  )
}

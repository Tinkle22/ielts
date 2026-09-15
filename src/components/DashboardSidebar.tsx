"use client"

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Bot,
  CreditCard,
  Headphones,
  Home,
  LineChart,
  LogIn,
  LogOut,
  Mic,
  PenTool,
  Sparkles,
  Target,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { BrandMark } from '@/components/brand/BrandMark'
import { cn } from '@/lib/utils'

type NavItem = {
  icon: React.ComponentType<{ className?: string }>
  label: string
  href: string
}

const practiceItems: NavItem[] = [
  { icon: Home, label: 'Home', href: '/dashboard' },
  { icon: Bot, label: 'AI Tutor', href: '/ai-tutor' },
  { icon: Mic, label: 'Speaking', href: '/dashboard/speaking' },
  { icon: PenTool, label: 'Writing', href: '/dashboard/writing' },
  { icon: Target, label: 'Mock Test', href: '/speaking/mock-test' },
  { icon: Sparkles, label: 'Tips', href: '/dashboard/speaking-tips' },
]

const accountItems: NavItem[] = [
  { icon: Headphones, label: 'Contact Support', href: '/dashboard/support' },
  { icon: LineChart, label: 'History', href: '/dashboard/history' },
  { icon: CreditCard, label: 'Subscription', href: '/dashboard/subscription' },
]

const mobileItems: NavItem[] = [
  { icon: Home, label: 'Home', href: '/dashboard' },
  { icon: Bot, label: 'Tutor', href: '/ai-tutor' },
  { icon: Mic, label: 'Speaking', href: '/dashboard/speaking' },
  { icon: PenTool, label: 'Writing', href: '/dashboard/writing' },
  { icon: Target, label: 'Mock', href: '/speaking/mock-test' },
]

const isItemActive = (pathname: string, href: string) => {
  if (href === '/dashboard') return pathname === '/dashboard'
  return pathname.startsWith(href)
}

function SidebarSection({ title, items, pathname }: { title: string; items: NavItem[]; pathname: string }) {
  return (
    <section className="space-y-2">
      <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">{title}</p>
      <div className="space-y-1">
        {items.map((item) => {
          const active = isItemActive(pathname, item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
                active ? 'bg-primary text-white shadow-[0_10px_20px_-16px_rgba(29,78,216,0.9)]' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

export function DashboardSidebar() {
  const pathname = usePathname()
  const { signOut, user } = useAuth()

  const handleLogout = async () => {
    try {
      await signOut()
    } catch (error) {
      console.error('Logout failed', error)
    }
  }

  return (
    <>
      <aside className="hidden h-screen w-72 shrink-0 flex-col border-r border-slate-200/80 bg-white/80 backdrop-blur-xl md:sticky md:top-0 md:flex">
        <div className="border-b border-slate-200/70 px-5 py-5">
          <BrandMark href="/dashboard" size="md" />
          <p className="mt-2 text-xs font-medium text-slate-500">Student workspace</p>
        </div>

        <nav className="flex-1 space-y-7 overflow-y-auto px-3 py-5">
          <SidebarSection title="Practice" items={practiceItems} pathname={pathname} />
          <SidebarSection title="Account" items={accountItems} pathname={pathname} />

          <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-blue-700">Today</p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">Complete one speaking task to keep your score moving.</p>
            <Link
              href="/dashboard/speaking"
              className="mt-3 inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-white transition hover:bg-primary-hover"
            >
              Start speaking
            </Link>
          </div>
        </nav>

        <div className="border-t border-slate-200/70 p-3">
          {user ? (
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <LogIn className="h-4 w-4" />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </aside>

      <nav
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200/80 bg-white/95 px-2 py-2 backdrop-blur md:hidden"
        aria-label="Mobile"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
          {mobileItems.map((item) => {
            const active = isItemActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold transition-all',
                  active ? 'bg-primary text-white' : 'text-slate-500 hover:bg-slate-100'
                )}
              >
                <item.icon className="h-[18px] w-[18px]" />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}

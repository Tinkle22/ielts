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
  LogOut,
  Mic,
  PenTool,
  Sparkles,
  Target,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'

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
  { icon: Headphones, label: 'Support', href: '/dashboard/support' },
]

const isItemActive = (pathname: string, href: string) => {
  if (href === '/dashboard') return pathname === '/dashboard'
  return pathname.startsWith(href)
}

function SidebarSection({ title, items, pathname }: { title: string; items: NavItem[]; pathname: string }) {
  return (
    <section className="space-y-2">
      <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{title}</p>
      <div className="space-y-1">
        {items.map((item) => {
          const active = isItemActive(pathname, item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                active
                  ? 'bg-linear-to-r from-blue-600 to-indigo-600 text-white shadow-[0_12px_26px_-16px_rgba(37,99,235,0.9)]'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-700'
                }`}
              >
                <item.icon className="h-4 w-4" />
              </span>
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
  const { signOut } = useAuth()

  const handleLogout = async () => {
    try {
      await signOut()
    } catch (error) {
      console.error('Logout failed', error)
    }
  }

  return (
    <>
      <aside className="glass-panel hidden h-screen w-76 flex-col border-r border-slate-200/80 md:sticky md:top-0 md:flex">
        <div className="border-b border-slate-200/70 px-5 py-5">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-linear-to-br from-blue-600 to-indigo-600 text-base font-bold text-white shadow-sm">
              IP
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-700">IELTS PREP</p>
              <p className="mt-0.5 text-sm font-medium text-slate-700">Student Dashboard</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-4 py-5">
          <SidebarSection title="Practice" items={practiceItems} pathname={pathname} />
          <SidebarSection title="Account" items={accountItems} pathname={pathname} />

          <div className="rounded-2xl border border-blue-100 bg-linear-to-br from-blue-50 to-indigo-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.11em] text-blue-700">Quick Action</p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">Do one speaking task today to keep your score trending upward.</p>
            <Link
              href="/dashboard/speaking"
              className="mt-3 inline-flex h-9 items-center rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              Start Speaking
            </Link>
          </div>
        </nav>

        <div className="border-t border-slate-200/70 p-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-[18px] w-[18px]" />
            <span className="whitespace-nowrap">Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200/80 bg-white/95 px-3 py-2 backdrop-blur md:hidden">
        <div className="no-scrollbar overflow-x-auto">
          <div className="mx-auto flex min-w-max items-center gap-2">
            {mobileItems.map((item) => {
              const active = isItemActive(pathname, item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-w-[78px] flex-col items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-semibold transition-all ${
                    active
                      ? 'bg-blue-600 text-white shadow-[0_10px_20px_-14px_rgba(37,99,235,0.9)]'
                      : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <item.icon className="h-[18px] w-[18px]" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </Link>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}

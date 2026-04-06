import React from 'react'
import type { Metadata } from 'next'
import { DashboardSidebar } from '@/components/DashboardSidebar'
import { TopBarLoader } from '@/components/TopBarLoader'

export const metadata: Metadata = {
  title: 'Dashboard',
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

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="relative flex min-h-screen bg-transparent">
      <TopBarLoader scope="dashboard" />

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-24 top-16 h-72 w-72 rounded-full bg-blue-200/35 blur-3xl" />
        <div className="absolute right-[-6rem] top-0 h-80 w-80 rounded-full bg-cyan-200/30 blur-3xl" />
        <div className="absolute bottom-[-5rem] left-1/3 h-72 w-72 rounded-full bg-indigo-200/25 blur-3xl" />
      </div>

      <DashboardSidebar />

      <div className="relative mb-20 flex min-w-0 flex-1 flex-col md:mb-0">{children}</div>
    </div>
  )
}

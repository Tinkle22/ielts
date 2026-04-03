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
    <div className="flex min-h-screen bg-slate-50">
      <TopBarLoader scope="dashboard" />
      <DashboardSidebar />
      <div className="mb-16 flex min-w-0 flex-1 flex-col md:mb-0">{children}</div>
    </div>
  )
}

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
      <DashboardSidebar />
      <div className="relative mb-20 min-w-0 flex-1 md:mb-0">{children}</div>
    </div>
  )
}

import React from 'react';
import { DashboardSidebar } from '@/components/DashboardSidebar';
import { TopBarLoader } from '@/components/TopBarLoader';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <TopBarLoader scope="dashboard" />
      <DashboardSidebar />
      <div className="flex-1 flex flex-col min-w-0 mb-16 md:mb-0">
        {children}
      </div>
    </div>
  );
}

"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  Home, 
  Mic, 
  PenTool, 
  MessageSquare, 
  LineChart, 
  LogOut,
  Settings,
  Menu,
  Bell
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { NotificationBell } from '@/components/NotificationBell';

const navItems = [
  { icon: Home, label: 'Home', href: '/dashboard' },
  { icon: Mic, label: 'Speaking', href: '/dashboard/speaking' },
  { icon: PenTool, label: 'Writing', href: '/dashboard/writing' },
  { icon: MessageSquare, label: 'Messages', href: '/dashboard/messages' },
  { icon: LineChart, label: 'History', href: '/dashboard/history' },
];

export function DashboardSidebar() {
  const pathname = usePathname();
  const { signOut } = useAuth();

  const handleLogout = async () => {
    try {
      await signOut();
      // Router push is handled in signOut context method, but we can double check or force reload if needed
      // The context signOut already does router.push('/login')
    } catch (error) {
      console.error('Logout failed', error);
    }
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-100 h-screen sticky top-0 left-0 overflow-y-auto">
        <div className="p-6 border-b border-slate-50">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white font-bold text-lg">
              IP
            </div>
            <span className="font-bold text-lg tracking-tight text-slate-900">IELTS Prep</span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                  isActive
                    ? 'bg-primary/5 text-primary'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <item.icon className={`w-5 h-5 ${isActive ? 'fill-current' : ''}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Notification Bell in Sidebar Footer for Desktop */}
        <div className="px-4 py-2">
           <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50">
             <span className="text-sm font-medium text-slate-600">Notifications</span>
             <NotificationBell />
           </div>
        </div>

        <div className="p-4 border-t border-slate-50">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-slate-600 hover:bg-slate-50 hover:text-red-600 w-full transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-6 py-3 pb-safe z-50">
        <div className="flex justify-between items-center max-w-md mx-auto">
          {navItems.map((item) => {
             const isActive = pathname === item.href;
             return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 ${
                  isActive ? 'text-primary' : 'text-slate-400'
                }`}
              >
                <item.icon className={`w-6 h-6 ${isActive ? 'fill-current' : ''}`} />
                <span className="text-[10px] font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}

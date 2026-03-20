"use client";

import React, { useState } from 'react';
import { Bell, Check, Loader2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { InlineAsyncState } from '@/components/ui/InlineAsyncState';

type Notification = {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  is_read: boolean;
  created_at: string;
  link?: string;
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const router = useRouter();

  const { isLoading, error, retry, reload } = useAsyncResource<void>(
    async (signal) => {
      const res = await fetch('/api/notifications', { signal });
      const payload = (await res.json().catch(() => null)) as Notification[] | { error?: string } | null;

      if (!res.ok) {
        const message = payload && !Array.isArray(payload) ? payload.error : null;
        throw new Error(message || 'Failed to fetch notifications');
      }

      if (!Array.isArray(payload)) {
        throw new Error('Unexpected notifications response shape.');
      }

      if (signal.aborted) return;
      setNotifications(payload);
    },
    {
      pageKey: 'dashboard-notifications',
      timeoutMs: 12000,
    }
  );

  const markAsRead = async (id: string, link?: string) => {
    try {
      await fetch(`/api/notifications/${id}/read`, { method: 'POST' });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );

      if (link) {
        router.push(link);
      }
    } catch (markError) {
      console.error('Failed to mark notification as read', markError);
    }
  };

  const markAllAsRead = async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));

    unreadIds.forEach((id) => {
      fetch(`/api/notifications/${id}/read`, { method: 'POST' }).catch(console.error);
    });
  };

  if (isLoading && notifications.length === 0) {
    return <div className="p-8 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-slate-300" /></div>;
  }

  if (error && notifications.length === 0) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <InlineAsyncState title="Could not load notifications" message={error} onRetry={retry} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <header className="px-6 pt-12 pb-6 bg-white border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="p-2 -ml-2 rounded-full hover:bg-slate-50 transition-colors md:hidden">
              <ArrowLeft className="w-5 h-5 text-slate-600" />
            </Link>
            <h1 className="text-xl font-bold text-slate-900">Notifications</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void reload();
              }}
              className="text-sm font-medium text-slate-600 hover:underline"
            >
              Refresh
            </button>
            {notifications.some((n) => !n.is_read) && (
              <button
                onClick={markAllAsRead}
                className="text-sm font-medium text-primary hover:underline flex items-center gap-1"
              >
                <Check className="w-4 h-4" />
                Mark all as read
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {error ? (
          <div className="mb-6">
            <InlineAsyncState title="Could not refresh notifications" message={error} onRetry={retry} />
          </div>
        ) : null}

        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 border-dashed">
              <Bell className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900">No notifications</h3>
              <p className="text-slate-500 mt-1">{"You're all caught up!"}</p>
            </div>
          ) : (
            notifications.map((notification) => (
              <div
                key={notification.id}
                onClick={() => markAsRead(notification.id, notification.link)}
                className={`p-4 bg-white rounded-xl border border-slate-200 hover:border-primary/30 transition-all cursor-pointer group ${
                  !notification.is_read ? 'bg-blue-50/30 border-blue-100' : ''
                }`}
              >
                <div className="flex gap-4">
                  <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                    !notification.is_read ? 'bg-primary' : 'bg-slate-300'
                  }`} />
                  <div className="flex-1">
                    <div className="flex justify-between items-start">
                      <h3 className={`text-base ${!notification.is_read ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                        {notification.title}
                      </h3>
                      <span className="text-xs text-slate-400 whitespace-nowrap ml-4">
                        {new Date(notification.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {notification.message}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

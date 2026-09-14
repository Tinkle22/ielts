"use client";

import React, { useState } from 'react';
import { Bell, Check, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'
import { AppPage, PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'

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
    <AppPage>
      <PageHeader
        title="Notifications"
        description="Updates from your practice and account."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="small"
              onClick={() => {
                void reload()
              }}
            >
              Refresh
            </Button>
            {notifications.some((n) => !n.is_read) ? (
              <Button variant="outline" size="small" onClick={markAllAsRead}>
                <Check className="h-4 w-4" />
                Mark all as read
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="mt-8">
        {error ? (
          <div className="mb-6">
            <InlineAsyncState title="Could not refresh notifications" message={error} onRetry={retry} />
          </div>
        ) : null}

        <div className="space-y-3">
          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-6 w-6" />}
              title="No notifications"
              description="You're all caught up."
            />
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
      </div>
    </AppPage>
  );
}

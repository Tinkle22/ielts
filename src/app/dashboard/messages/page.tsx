"use client";

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Plus, MessageSquare, ChevronRight, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { InlineAsyncState } from '@/components/ui/InlineAsyncState';

type Conversation = {
  id: string;
  subject: string;
  status: string;
  updated_at: string;
  profiles: {
    email: string;
  };
};

export default function UserMessagesPage() {
  const { user, loading: authLoading } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [creatingLoading, setCreatingLoading] = useState(false);
  const router = useRouter();

  const { isLoading, error, retry, reload } = useAsyncResource<void>(
    async (signal) => {
      if (!user) {
        setConversations([]);
        return;
      }

      const res = await fetch('/api/conversations', { signal });
      const payload = (await res.json().catch(() => null)) as Conversation[] | { error?: string } | null;

      if (!res.ok) {
        const message = payload && !Array.isArray(payload) ? payload.error : null;
        throw new Error(message || 'Failed to fetch conversations');
      }

      if (!Array.isArray(payload)) {
        throw new Error('Unexpected conversations response shape.');
      }

      if (signal.aborted) return;
      setConversations(payload);
    },
    {
      enabled: Boolean(user),
      watch: [user?.id],
      pageKey: 'dashboard-messages',
      timeoutMs: 12000,
    }
  );

  useEffect(() => {
    if (!user && !authLoading) {
      setConversations([]);
    }
  }, [user, authLoading]);

  const createConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim() || !newMessage.trim()) return;

    setCreatingLoading(true);
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: newSubject,
          message: newMessage,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        router.push(`/dashboard/messages/${data.id}`);
        return;
      }

      throw new Error('Failed to create conversation');
    } catch (createError) {
      console.error('Failed to create conversation', createError);
    } finally {
      setCreatingLoading(false);
    }
  };

  if (authLoading || (isLoading && conversations.length === 0)) {
    return <div className="p-8 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-slate-300" /></div>;
  }

  if (!user) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <InlineAsyncState title="Sign in required" message="Please sign in to view your messages." onRetry={retry} />
      </div>
    );
  }

  if (error && conversations.length === 0) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <InlineAsyncState title="Could not load messages" message={error} onRetry={retry} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <header className="px-6 pt-12 pb-6 bg-white border-b border-slate-100">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold text-slate-900">Messages</h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void reload();
              }}
              className="px-3 py-2 text-sm rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              Refresh
            </button>
            <button
              onClick={() => setIsCreating(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Message
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {error ? (
          <div className="mb-6">
            <InlineAsyncState title="Could not refresh messages" message={error} onRetry={retry} />
          </div>
        ) : null}

        {isCreating && (
          <div className="mb-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-4">
            <h2 className="text-lg font-semibold mb-4">Start a new conversation</h2>
            <form onSubmit={createConversation} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  placeholder="What is this regarding?"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Message</label>
                <textarea
                  required
                  rows={4}
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  placeholder="How can we help you?"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingLoading}
                  className="px-6 py-2 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50"
                >
                  {creatingLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Send Message'}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="space-y-3">
          {conversations.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 border-dashed">
              <MessageSquare className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900">No messages yet</h3>
              <p className="text-slate-500 mt-1">Contact support if you need help.</p>
            </div>
          ) : (
            conversations.map((conv) => (
              <Link
                key={conv.id}
                href={`/dashboard/messages/${conv.id}`}
                className="block bg-white p-4 rounded-xl border border-slate-200 hover:border-primary/30 hover:shadow-md transition-all group"
              >
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-semibold text-slate-900 group-hover:text-primary transition-colors">
                      {conv.subject || 'No Subject'}
                    </h3>
                    <p className="text-sm text-slate-500 mt-1">
                      Last updated: {new Date(conv.updated_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-2 py-1 rounded-md text-xs font-medium capitalize ${
                      conv.status === 'open' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {conv.status}
                    </span>
                    <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-primary transition-colors" />
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

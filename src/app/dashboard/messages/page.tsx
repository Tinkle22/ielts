"use client"

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, Loader2, MessageSquare, Plus, RefreshCcw } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'

type Conversation = {
  id: string
  subject: string
  status: string
  updated_at: string
  profiles?: {
    email: string
  }
}

export default function UserMessagesPage() {
  const { user, loading: authLoading } = useAuth()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [isCreating, setIsCreating] = useState(false)
  const [newSubject, setNewSubject] = useState('')
  const [newMessage, setNewMessage] = useState('')
  const [creatingLoading, setCreatingLoading] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const router = useRouter()

  const { isLoading, error, retry, reload } = useAsyncResource<void>(
    async (signal) => {
      if (!user) {
        setConversations([])
        return
      }

      const response = await fetch('/api/conversations', { signal })
      const payload = (await response.json().catch(() => null)) as Conversation[] | { error?: string } | null

      if (!response.ok) {
        const message = payload && !Array.isArray(payload) ? payload.error : null
        throw new Error(message || 'Failed to fetch conversations')
      }

      if (!Array.isArray(payload)) {
        throw new Error('Unexpected conversations response shape.')
      }

      if (signal.aborted) return
      setConversations(payload)
    },
    {
      enabled: Boolean(user),
      watch: [user?.id],
      pageKey: 'dashboard-messages',
      timeoutMs: 12000,
    }
  )

  useEffect(() => {
    if (!user && !authLoading) {
      setConversations([])
    }
  }, [user, authLoading])

  const createConversation = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!newSubject.trim() || !newMessage.trim()) return

    setCreateError(null)
    setCreatingLoading(true)

    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: newSubject,
          message: newMessage,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        router.push(`/dashboard/messages/${data.id}`)
        return
      }

      throw new Error('Failed to create conversation')
    } catch (requestError) {
      console.error('Failed to create conversation', requestError)
      setCreateError('Could not start a new conversation. Please try again.')
    } finally {
      setCreatingLoading(false)
    }
  }

  if (authLoading || (isLoading && conversations.length === 0)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
        <InlineAsyncState title="Sign in required" message="Please sign in to view your messages." onRetry={retry} />
      </div>
    )
  }

  if (error && conversations.length === 0) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
        <InlineAsyncState title="Could not load messages" message={error} onRetry={retry} />
      </div>
    )
  }

  return (
    <div className="pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Messages</h1>
            <p className="mt-1 text-sm text-slate-600">Contact support and continue your conversations.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="small"
              className="h-10 whitespace-nowrap"
              onClick={() => {
                void reload()
              }}
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </Button>
            <Button
              size="small"
              className="h-10 whitespace-nowrap"
              onClick={() => {
                setCreateError(null)
                setIsCreating(true)
              }}
            >
              <Plus className="h-4 w-4" />
              New Message
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 pt-6 sm:px-6">
        {error ? <InlineAsyncState title="Could not refresh messages" message={error} onRetry={retry} /> : null}

        {isCreating ? (
          <section className="surface-card rounded-3xl p-6 sm:p-7">
            <div className="mb-5">
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">Start a new conversation</h2>
              <p className="mt-1 text-sm text-slate-600">Send your question and our support team will respond here.</p>
            </div>

            {createError ? (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{createError}</div>
            ) : null}

            <form onSubmit={createConversation} className="space-y-4">
              <div>
                <label htmlFor="message-subject" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Subject
                </label>
                <input
                  id="message-subject"
                  type="text"
                  required
                  value={newSubject}
                  onChange={(event) => setNewSubject(event.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 shadow-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="What do you need help with?"
                />
              </div>

              <div>
                <label htmlFor="message-body" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Message
                </label>
                <textarea
                  id="message-body"
                  required
                  rows={5}
                  value={newMessage}
                  onChange={(event) => setNewMessage(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="Tell us what is happening and what support you need."
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="small"
                  className="h-10 whitespace-nowrap"
                  onClick={() => {
                    setIsCreating(false)
                    setCreateError(null)
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" size="small" className="h-10 min-w-[130px] whitespace-nowrap" disabled={creatingLoading}>
                  {creatingLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Send Message
                </Button>
              </div>
            </form>
          </section>
        ) : null}

        <section className="surface-card rounded-3xl p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Conversations</h2>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {conversations.length} total
            </span>
          </div>

          {conversations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-12 text-center">
              <MessageSquare className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="mt-4 text-lg font-semibold text-slate-900">No messages yet</h3>
              <p className="mt-1 text-sm text-slate-600">Start a conversation if you need support.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {conversations.map((conversation) => {
                const isOpen = conversation.status === 'open'

                return (
                  <Link
                    key={conversation.id}
                    href={`/dashboard/messages/${conversation.id}`}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 transition-all hover:border-blue-200 hover:bg-blue-50/35"
                  >
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                        {conversation.subject || 'No Subject'}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Last updated {new Date(conversation.updated_at).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${
                          isOpen
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {conversation.status}
                      </span>
                      <ChevronRight className="h-4.5 w-4.5 text-slate-400 transition-colors group-hover:text-blue-600" />
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

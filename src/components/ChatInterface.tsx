"use client"

import React, { useEffect, useRef, useState } from 'react'
import { Loader2, Send, Shield, User } from 'lucide-react'
import { createClient } from '@/lib/supabaseClient'
import { Button } from '@/components/ui/Button'

type Message = {
  id: string
  content: string
  sender_id: string
  created_at: string
  sender?: {
    email: string
    role: string
  }
}

type ChatInterfaceProps = {
  conversationId: string
  currentUserId: string
}

export function ChatInterface({ conversationId, currentUserId }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const supabase = createClient()

  const fetchMessages = async () => {
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`)
      if (!response.ok) {
        throw new Error('Failed to fetch messages')
      }
      const data = (await response.json()) as Message[]
      setMessages(data)
      setLoadError(null)
    } catch (error) {
      console.error('Failed to fetch messages', error)
      setLoadError('Could not load conversation messages.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchMessages()

    const channel = supabase
      .channel(`conversation:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        async () => {
          await fetchMessages()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!newMessage.trim()) return

    setSending(true)
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newMessage }),
      })

      if (response.ok) {
        setNewMessage('')
      }
    } catch (error) {
      console.error('Failed to send message', error)
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return (
      <div className="surface-card flex h-[70vh] min-h-[540px] items-center justify-center rounded-3xl">
        <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
      </div>
    )
  }

  return (
    <section className="surface-card flex h-[70vh] min-h-[540px] flex-col overflow-hidden rounded-3xl p-0">
      <div className="flex items-center justify-between border-b border-slate-200/80 bg-white/80 px-5 py-4 backdrop-blur">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Support Conversation</h2>
          <p className="text-xs text-slate-600">Responses appear here in real time.</p>
        </div>
        <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
          {messages.length} message{messages.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto bg-slate-50/70 px-4 py-4 sm:px-5">
        {loadError ? (
          <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{loadError}</div>
        ) : null}

        {messages.length === 0 ? (
          <div className="mt-20 rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">No messages yet.</p>
            <p className="mt-1 text-xs text-slate-500">Start the conversation below.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message) => {
              const isMe = message.sender_id === currentUserId
              const isAdmin = message.sender?.role === 'admin'

              return (
                <div key={message.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 sm:max-w-[80%] ${
                      isMe
                        ? 'rounded-br-md bg-linear-to-r from-blue-600 to-indigo-600 text-white shadow-[0_16px_28px_-18px_rgba(37,99,235,0.9)]'
                        : 'rounded-bl-md border border-slate-200 bg-white text-slate-800 shadow-sm'
                    }`}
                  >
                    {!isMe ? (
                      <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold">
                        {isAdmin ? (
                          <>
                            <Shield className="h-3.5 w-3.5 text-emerald-600" />
                            <span className="text-emerald-700">Admin</span>
                          </>
                        ) : (
                          <>
                            <User className="h-3.5 w-3.5 text-slate-400" />
                            <span className="text-slate-500">{message.sender?.email?.split('@')[0] || 'User'}</span>
                          </>
                        )}
                      </div>
                    ) : null}

                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
                    <p className={`mt-1.5 text-[10px] ${isMe ? 'text-white/75' : 'text-slate-400'}`}>
                      {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={sendMessage} className="border-t border-slate-200/80 bg-white/90 p-3 backdrop-blur sm:p-4">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={(event) => setNewMessage(event.target.value)}
            placeholder="Type your message..."
            className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 shadow-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
            disabled={sending}
          />

          <Button
            type="submit"
            size="small"
            className="h-11 min-w-[48px] whitespace-nowrap px-3 sm:min-w-[110px]"
            disabled={sending || !newMessage.trim()}
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span className="hidden sm:inline">Send</span>
          </Button>
        </div>
      </form>
    </section>
  )
}

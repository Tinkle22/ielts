"use client"

import React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { ChatInterface } from '@/components/ChatInterface'
import { Button } from '@/components/ui/Button'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'

export default function UserConversationPage() {
  const params = useParams()
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const conversationId = params?.id as string

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
        <InlineAsyncState title="Sign in required" message="Please sign in to view this conversation." />
      </div>
    )
  }

  return (
    <div className="pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-4 sm:px-6">
          <Button
            variant="outline"
            size="small"
            className="h-10 whitespace-nowrap"
            onClick={() => router.push('/dashboard/messages')}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Messages
          </Button>

          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Conversation</h1>
            <p className="text-sm text-slate-600">View and send support messages.</p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
        <ChatInterface conversationId={conversationId} currentUserId={user.id} />
      </main>
    </div>
  )
}

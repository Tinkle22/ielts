"use client";

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { ChatInterface } from '@/components/ChatInterface';
import { ArrowLeft } from 'lucide-react';

export default function UserConversationPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const conversationId = params?.id as string;

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <header className="px-6 pt-12 pb-6 bg-white border-b border-slate-100">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <button 
            onClick={() => router.push('/dashboard/messages')}
            className="p-2 -ml-2 rounded-full hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <h1 className="text-xl font-bold text-slate-900">Conversation</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        <ChatInterface conversationId={conversationId} currentUserId={user.id} />
      </main>
    </div>
  );
}

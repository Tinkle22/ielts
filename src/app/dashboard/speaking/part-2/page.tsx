"use client";

import React from 'react';
import Link from 'next/link';
import { SPEAKING_QUESTIONS } from '@/lib/constants';
import { Mic, ChevronRight, ArrowLeft, PlusCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function Part2TopicsPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-slate-50 pb-24 md:pb-12">
      {/* Header */}
      <header className="px-6 pt-12 pb-6 bg-white border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Link href="/dashboard/speaking" className="p-2 -ml-2 rounded-full hover:bg-slate-50 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Part 2 Topics</h1>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 pt-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Custom Question Card */}
          <button 
            onClick={() => router.push(`/speaking?q=${SPEAKING_QUESTIONS.length - 1}`)}
            className="group relative overflow-hidden bg-white p-6 rounded-2xl border-2 border-dashed border-slate-300 hover:border-primary/50 transition-all text-left flex flex-col justify-center min-h-[200px]"
          >
            <div className="flex flex-col items-center gap-4 text-center w-full">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                <PlusCircle className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-lg">Create Custom Topic</h3>
                <p className="text-sm text-slate-500 mt-1">Practice with your own topic</p>
              </div>
            </div>
          </button>

          {/* Sample Questions */}
          {SPEAKING_QUESTIONS.slice(0, SPEAKING_QUESTIONS.length - 1).map((q, i) => (
            <button
              key={q.id}
              onClick={() => router.push(`/speaking?q=${i}`)}
              className="group bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-primary/20 transition-all text-left flex flex-col h-full"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold text-xs shrink-0 group-hover:bg-primary group-hover:text-white transition-colors">
                  {i + 1}
                </div>
                 <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                    <Mic className="w-3 h-3" />
                    <span>Part 2</span>
                  </div>
              </div>
              
              <h3 className="text-slate-900 font-bold mb-2 group-hover:text-primary transition-colors">
                {q.topic}
              </h3>
              
              <div className="text-slate-500 text-sm space-y-1 mb-4 line-clamp-3">
                 {q.bullets.slice(0, 2).map((bullet, idx) => (
                   <p key={idx}>• {bullet}</p>
                 ))}
                 {q.bullets.length > 2 && <p>...</p>}
              </div>
              
              <div className="mt-auto flex items-center justify-between text-primary text-sm font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                <span>Start Practice</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

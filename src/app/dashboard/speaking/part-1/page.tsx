"use client";

import React from 'react';
import Link from 'next/link';
import { SPEAKING_PART_1_TOPICS } from '@/lib/constants';
import { MessageCircle, ChevronRight, ArrowLeft, PlusCircle, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function Part1TopicsPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-slate-50 pb-24 md:pb-12">
      {/* Header */}
      <header className="px-6 pt-12 pb-6 bg-white border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Link href="/dashboard/speaking" className="p-2 -ml-2 rounded-full hover:bg-slate-50 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Part 1 Topics</h1>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 pt-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          
          {/* Custom Question Card */}
          <button 
            onClick={() => router.push(`/speaking/part-1?q=${SPEAKING_PART_1_TOPICS.length - 1}`)}
            className="group relative overflow-hidden bg-white p-6 rounded-2xl border-2 border-dashed border-slate-300 hover:border-primary/50 transition-all text-left flex flex-col justify-center min-h-[200px]"
          >
            <div className="flex flex-col items-center gap-4 text-center w-full">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                <PlusCircle className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-lg">Custom Interview</h3>
                <p className="text-sm text-slate-500 mt-1">General questions about yourself</p>
              </div>
            </div>
          </button>

          {/* Sample Topics */}
          {SPEAKING_PART_1_TOPICS.slice(0, SPEAKING_PART_1_TOPICS.length - 1).map((topic, i) => (
            <button
              key={topic.id}
              onClick={() => router.push(`/speaking/part-1?q=${i}`)}
              className="group bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-primary/20 transition-all text-left flex flex-col h-full"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-500 font-bold text-xs shrink-0 group-hover:bg-blue-500 group-hover:text-white transition-colors">
                  {i + 1}
                </div>
                 <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                    <MessageCircle className="w-3 h-3" />
                    <span>Part 1</span>
                  </div>
              </div>
              
              <h3 className="text-slate-900 font-bold mb-2 group-hover:text-primary transition-colors">
                {topic.title}
              </h3>
              
              <div className="text-slate-500 text-sm space-y-2 mb-4">
                 <div className="flex items-start gap-2">
                    <Sparkles className="w-3 h-3 mt-1 shrink-0 text-amber-400" />
                    <span className="line-clamp-2">{topic.questions[0]}</span>
                 </div>
                 <div className="flex items-start gap-2">
                    <Sparkles className="w-3 h-3 mt-1 shrink-0 text-amber-400" />
                    <span className="line-clamp-2">{topic.questions[1]}</span>
                 </div>
              </div>
              
              <div className="mt-auto flex items-center justify-between text-primary text-sm font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                <span>Start Interview</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

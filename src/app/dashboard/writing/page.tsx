
"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PenTool, ChevronRight, ArrowLeft, PlusCircle, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

type WritingQuestion = {
  id: string;
  prompt: string;
  created_at: string;
};

export default function WritingPracticePage() {
  const router = useRouter();
  const [questions, setQuestions] = useState<WritingQuestion[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const loadQuestions = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch('/api/questions?type=writing');
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setQuestions([]);
          setLoadError(data.error || 'Failed to load questions');
        } else {
          setQuestions((data.items ?? []) as WritingQuestion[]);
        }
      } catch {
        if (cancelled) return;
        setQuestions([]);
        setLoadError('Failed to load questions');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadQuestions();
    return () => {
      cancelled = true;
    };
  }, []);

  const customIndex = questions.length;

  return (
    <div className="min-h-screen bg-slate-50 pb-24 md:pb-12">
      {/* Header */}
      <header className="px-6 pt-12 pb-6 bg-white border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Link href="/dashboard" className="p-2 -ml-2 rounded-full hover:bg-slate-50 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Writing Topics</h1>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 pt-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Custom Question Card */}
          <button 
            onClick={() => router.push(`/writing?q=${customIndex}`)}
            className="group relative overflow-hidden bg-white p-6 rounded-2xl border-2 border-dashed border-slate-300 hover:border-primary/50 transition-all text-left flex flex-col justify-center min-h-[200px]"
          >
            <div className="flex flex-col items-center gap-4 text-center w-full">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                <PlusCircle className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-lg">Create Custom Prompt</h3>
                <p className="text-sm text-slate-500 mt-1">Practice with your own question</p>
              </div>
            </div>
          </button>

          {loading ? (
            <>
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={`loading-${index}`}
                  className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-pulse"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-8 h-8 rounded-full bg-slate-200" />
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-3 h-3 text-slate-300 animate-spin" />
                      <div className="h-3 w-12 bg-slate-200 rounded" />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="h-3 bg-slate-200 rounded w-full" />
                    <div className="h-3 bg-slate-200 rounded w-5/6" />
                    <div className="h-3 bg-slate-200 rounded w-4/6" />
                  </div>
                </div>
              ))}
            </>
          ) : (
            questions.map((q, i) => (
              <button
                key={q.id}
                onClick={() => router.push(`/writing?q=${i}`)}
                className="group bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-primary/20 transition-all text-left flex flex-col h-full"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold text-xs shrink-0 group-hover:bg-primary group-hover:text-white transition-colors">
                    {i + 1}
                  </div>
                   <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                      <PenTool className="w-3 h-3" />
                      <span>Task 2</span>
                    </div>
                </div>
                
                <p className="text-slate-700 font-medium leading-relaxed group-hover:text-slate-900 line-clamp-4 flex-1">
                  {q.prompt}
                </p>
                
                <div className="mt-4 flex items-center justify-between text-primary text-sm font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>Start Practice</span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            ))
          )}
        </div>
        {loadError && (
          <div className="text-sm text-red-500 px-2">
            {loadError}
          </div>
        )}
      </main>
    </div>
  );
}

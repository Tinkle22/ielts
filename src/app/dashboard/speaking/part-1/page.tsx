"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageCircle, ChevronRight, ArrowLeft, PlusCircle, Sparkles, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Part1Topic = {
  id: string;
  title: string;
  questions: string[];
};

export default function Part1TopicsPage() {
  const router = useRouter();
  const [topics, setTopics] = useState<Part1Topic[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const loadTopics = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch('/api/questions?type=speaking&part=part-1');
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setTopics([]);
          setLoadError(data.error || 'Failed to load topics');
        } else {
          const items = (data.items ?? []).map((item: { id: string; title?: string | null; questions?: string[] | null }) => ({
            id: item.id,
            title: item.title ?? 'Untitled',
            questions: item.questions ?? [],
          }));
          setTopics(items);
        }
      } catch {
        if (cancelled) return;
        setTopics([]);
        setLoadError('Failed to load topics');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadTopics();
    return () => {
      cancelled = true;
    };
  }, []);

  const customIndex = topics.length;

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
            onClick={() => router.push(`/speaking/part-1?q=${customIndex}`)}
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
                  <div className="h-4 bg-slate-200 rounded w-3/4 mb-4" />
                  <div className="space-y-3">
                    <div className="h-3 bg-slate-200 rounded w-full" />
                    <div className="h-3 bg-slate-200 rounded w-5/6" />
                  </div>
                </div>
              ))}
            </>
          ) : (
            topics.map((topic, i) => (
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
                      <span className="line-clamp-2">{topic.questions[0] ?? 'Practice with this topic'}</span>
                   </div>
                   <div className="flex items-start gap-2">
                      <Sparkles className="w-3 h-3 mt-1 shrink-0 text-amber-400" />
                      <span className="line-clamp-2">{topic.questions[1] ?? 'Get ready for follow-up questions'}</span>
                   </div>
                </div>
                
                <div className="mt-auto flex items-center justify-between text-primary text-sm font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>Start Interview</span>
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

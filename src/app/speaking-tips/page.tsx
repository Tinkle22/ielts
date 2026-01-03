/* eslint-disable react/no-unescaped-entities */
"use client";

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  Mic, 
  MessageCircle, 
  Clock, 
  Brain, 
  Bookmark, 
  ChevronRight, 
  Sparkles,
  Play
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { CtaButton } from '@/components/ui/CtaButton';
import { SPEAKING_TIPS, TipCategory } from '@/lib/speakingTipsData';
import { cn } from '@/lib/utils';

const CATEGORIES: (TipCategory | 'All')[] = [
  'All', 
  'Fluency', 
  'Pronunciation', 
  'Vocabulary', 
  'Grammar', 
  'Coherence', 
  'Confidence'
];

const CATEGORY_COLORS: Record<TipCategory, string> = {
  Fluency: 'bg-blue-100 text-blue-700',
  Pronunciation: 'bg-purple-100 text-purple-700',
  Vocabulary: 'bg-green-100 text-green-700',
  Grammar: 'bg-orange-100 text-orange-700',
  Coherence: 'bg-pink-100 text-pink-700',
  Confidence: 'bg-yellow-100 text-yellow-700'
};

const ICON_MAP = {
  mic: Mic,
  message: MessageCircle,
  clock: Clock,
  brain: Brain
};

export default function SpeakingTipsPage() {
  const [selectedCategory, setSelectedCategory] = useState<TipCategory | 'All'>('All');
  const [savedTips, setSavedTips] = useState<Set<string>>(new Set());

  // Simple "Tip of the Day" logic based on date
  const tipOfTheDay = useMemo(() => {
    // Use the date to select a pseudo-random tip
    const now = new Date();
    const yearStart = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now.getTime() - yearStart.getTime()) / 86400000);
    const index = dayOfYear % SPEAKING_TIPS.length;
    return SPEAKING_TIPS[index];
  }, []);

  const filteredTips = useMemo(() => {
    if (selectedCategory === 'All') return SPEAKING_TIPS;
    return SPEAKING_TIPS.filter(tip => tip.category === selectedCategory);
  }, [selectedCategory]);

  const toggleSaveTip = (id: string) => {
    const newSaved = new Set(savedTips);
    if (newSaved.has(id)) {
      newSaved.delete(id);
    } else {
      newSaved.add(id);
    }
    setSavedTips(newSaved);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* 1. Header Section */}
      <header className="bg-white border-b border-slate-100 pt-12 pb-6 px-4 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center px-2 py-1 rounded-full bg-blue-50 text-xs font-medium text-blue-600 border border-blue-100">
              <Sparkles className="w-3 h-3 mr-1" />
              Coach Insights
            </span>
            <span className="text-xs text-slate-400">Updated Daily</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-1">IELTS Speaking Tips</h1>
          <p className="text-slate-500 text-sm">Practical advice to boost your band score.</p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-8">
        
        {/* 4. Tip of the Day Highlight */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-slate-800">Tip of the Day</h2>
          </div>
          
          <Card className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white border-none shadow-xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-3 opacity-10">
              <Brain className="w-32 h-32 transform rotate-12 translate-x-8 -translate-y-8" />
            </div>
            
            <div className="relative z-10">
              <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-sm mb-3 border border-white/10">
                {tipOfTheDay.category}
              </span>
              
              <p className="text-xl md:text-2xl font-medium leading-relaxed mb-6">
                "{tipOfTheDay.tip}"
              </p>
              
              {tipOfTheDay.example && (
                <div className="bg-white/10 rounded-xl p-4 mb-6 backdrop-blur-sm border border-white/5">
                  <p className="text-sm text-blue-100 uppercase tracking-wider font-bold mb-1">Example</p>
                  <p className="text-base text-white italic">"{tipOfTheDay.example}"</p>
                </div>
              )}

              <div className="flex items-center gap-3">
                 <button className="flex items-center text-sm font-medium text-blue-100 hover:text-white transition-colors">
                    <span className="bg-white/20 p-1.5 rounded-full mr-2">
                      <Play className="w-3 h-3 fill-current" />
                    </span>
                    Try this in your next practice
                 </button>
              </div>
            </div>
          </Card>
        </section>

        {/* 2. Tip Categories (Filterable) */}
        <section className="sticky top-[130px] z-10 -mx-4 px-4 py-2 bg-slate-50/95 backdrop-blur-sm border-b border-slate-200/50 md:static md:bg-transparent md:border-none md:p-0 md:mx-0">
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide snap-x">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all snap-start",
                  selectedCategory === cat
                    ? "bg-slate-900 text-white shadow-md transform scale-105"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* 3. Tip Cards (Core Content) */}
        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTips.map((tip) => {
            const Icon = ICON_MAP[tip.iconType];
            const isSaved = savedTips.has(tip.id);

            return (
              <Card 
                key={tip.id} 
                className="flex flex-col h-full hover:shadow-md transition-all duration-200 group border-slate-200"
              >
                <div className="flex justify-between items-start mb-3">
                  <span className={cn("px-2.5 py-1 rounded-md text-xs font-bold", CATEGORY_COLORS[tip.category])}>
                    {tip.category}
                  </span>
                  <button 
                    onClick={() => toggleSaveTip(tip.id)}
                    className="text-slate-300 hover:text-blue-500 transition-colors"
                  >
                    <Bookmark className={cn("w-5 h-5", isSaved && "fill-blue-500 text-blue-500")} />
                  </button>
                </div>

                <div className="flex-1">
                  <div className="flex gap-3 mb-2">
                    <div className="mt-1 flex-shrink-0">
                       <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                          <Icon className="w-4 h-4 text-slate-500" />
                       </div>
                    </div>
                    <p className="text-slate-800 font-medium leading-relaxed">
                      {tip.tip}
                    </p>
                  </div>

                  {tip.example && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                       <details className="group/details">
                          <summary className="flex items-center text-xs font-bold text-slate-400 uppercase tracking-wider cursor-pointer hover:text-blue-600 transition-colors list-none">
                            <span className="mr-1">View Example</span>
                            <ChevronRight className="w-3 h-3 transition-transform group-open/details:rotate-90" />
                          </summary>
                          <p className="mt-2 text-sm text-slate-600 italic bg-slate-50 p-3 rounded-lg border border-slate-100">
                            "{tip.example}"
                          </p>
                       </details>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </section>

        {/* 5. Call-to-Action Section */}
        <section className="mt-12 text-center py-10 bg-white rounded-3xl border border-slate-100 shadow-sm">
          <div className="max-w-md mx-auto px-4">
             <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <Mic className="w-8 h-8 text-blue-600" />
             </div>
             <h2 className="text-xl font-bold text-slate-900 mb-3">Ready to practice?</h2>
             <p className="text-slate-500 mb-8">
               Apply these tips in a real-time speaking simulation with our AI examiner.
             </p>
             <Link href="/dashboard/speaking">
               <CtaButton showArrow className="w-full sm:w-auto">
                 Practice Speaking Now
               </CtaButton>
             </Link>
          </div>
        </section>

      </main>
    </div>
  );
}

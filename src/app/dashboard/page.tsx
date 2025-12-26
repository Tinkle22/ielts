/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { 
  Mic, 
  PenTool, 
  Zap, 
  Calendar, 
  Home, 
  Settings, 
  MessageSquare, 
  ChevronRight,
  Target,
  LogOut,
  LineChart
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

// --- Helpers ---

function timeAgo(dateString: string | null) {
  if (!dateString) return 'No practice yet';
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + " years ago";
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + " months ago";
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + " days ago";
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + " hours ago";
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + " minutes ago";
  return "Just now";
}

function getStatus(score: string | number): 'good' | 'average' | 'improve' {
  const s = Number(score);
  if (isNaN(s)) return 'average';
  if (s >= 7.0) return 'good';
  if (s >= 6.0) return 'average';
  return 'improve';
}

// --- Components ---

const ProgressRing = ({ percentage, score, label }: { percentage: number; score: string; label: string }) => {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div className="relative w-40 h-40">
        <svg className="w-full h-full transform -rotate-90">
          <circle
            cx="80"
            cy="80"
            r={radius}
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            className="text-slate-100"
          />
          <circle
            cx="80"
            cy="80"
            r={radius}
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="text-primary transition-all duration-1000 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-800">
          <span className="text-4xl font-bold tracking-tighter">{score}</span>
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wide mt-1">Band</span>
        </div>
      </div>
      <p className="mt-2 text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
};

const SkillCard = ({ 
  icon: Icon, 
  title, 
  score, 
  metrics, 
  cta, 
  href,
  gradient 
}: { 
  icon: any; 
  title: string; 
  score: string; 
  metrics: { label: string; value: string; status: 'good' | 'average' | 'improve' }[]; 
  cta: string; 
  href: string;
  gradient: string;
}) => (
  <div className={`relative overflow-hidden rounded-3xl p-6 ${gradient} border border-white/20 shadow-sm group`}>
    <div className="absolute top-0 right-0 p-4 opacity-10">
      <Icon className="w-32 h-32" />
    </div>
    
    <div className="relative z-10">
      <div className="flex justify-between items-start mb-6">
        <div className="p-3 bg-white/90 backdrop-blur-sm rounded-2xl shadow-sm">
          <Icon className="w-6 h-6 text-slate-800" />
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold text-slate-900">{score}</div>
          <div className="text-xs font-medium text-slate-500 uppercase">Est. Band</div>
        </div>
      </div>

      <h3 className="text-lg font-bold text-slate-900 mb-4">{title}</h3>

      <div className="space-y-3 mb-6">
        {metrics.map((m, i) => (
          <div key={i} className="flex items-center justify-between text-sm">
            <span className="text-slate-600">{m.label}</span>
            <span className={`font-medium px-2 py-0.5 rounded-full text-xs ${
              m.status === 'good' ? 'bg-green-100 text-green-700' :
              m.status === 'average' ? 'bg-yellow-100 text-yellow-700' :
              'bg-red-100 text-red-700'
            }`}>
              {m.value}
            </span>
          </div>
        ))}
      </div>

      <Link href={href}>
        <button className="w-full py-3 bg-white/80 hover:bg-white backdrop-blur-sm rounded-xl font-semibold text-slate-900 transition-all shadow-sm hover:shadow active:scale-[0.98] flex items-center justify-center gap-2">
          {cta}
          <ChevronRight className="w-4 h-4 opacity-50" />
        </button>
      </Link>
    </div>
  </div>
);

const FeedbackSnapshot = ({ insights }: { insights: string[] }) => (
  <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
    <div className="flex items-center gap-2 mb-4">
      <Zap className="w-5 h-5 text-amber-500" />
      <h3 className="font-bold text-slate-900">AI Insights</h3>
    </div>
    <div className="space-y-3">
      {insights.length > 0 ? (
        insights.map((insight, i) => (
          <div key={i} className="flex gap-3 items-start">
            <div className={`w-1.5 h-1.5 rounded-full ${i === 0 ? 'bg-red-500' : 'bg-amber-500'} mt-2 shrink-0`} />
            <p className="text-sm text-slate-600 leading-relaxed">
              {insight}
            </p>
          </div>
        ))
      ) : (
        <div className="flex gap-3 items-start">
          <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-2 shrink-0" />
          <p className="text-sm text-slate-500 italic">
            Complete a speaking or writing test to unlock personalized AI insights.
          </p>
        </div>
      )}
    </div>
  </div>
);

const HabitCard = () => (
  <div className="bg-slate-900 rounded-3xl p-6 text-white shadow-lg relative overflow-hidden">
    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 blur-3xl rounded-full -mr-16 -mt-16" />
    
    <div className="relative z-10">
      <div className="flex items-center gap-2 mb-2 text-primary-foreground/80">
        <Target className="w-4 h-4" />
        <span className="text-xs font-bold uppercase tracking-wider">Today's Focus</span>
      </div>
      <h3 className="text-xl font-bold mb-4 leading-tight">Improve coherence in Writing Task 2</h3>
      <Link href="/dashboard/writing">
        <button className="bg-primary text-primary-foreground px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors">
          Practice Now
        </button>
      </Link>
    </div>
  </div>
);



const BottomNav = () => {
  const navItems = [
    { icon: Home, label: 'Home', href: '/dashboard', active: true },
    { icon: Mic, label: 'Speaking', href: '/dashboard/speaking', active: false },
    { icon: PenTool, label: 'Writing', href: '/dashboard/writing', active: false },
    { icon: LineChart, label: 'History', href: '/dashboard/history', active: false },
    { icon: MessageSquare, label: 'Feedback', href: '/feedback', active: false },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-md border-t border-slate-200 px-6 py-3 pb-safe z-50 md:hidden">
      <div className="flex justify-between items-center max-w-md mx-auto">
        {navItems.map((item, i) => (
          <Link href={item.href} key={i} className={`flex flex-col items-center gap-1 ${item.active ? 'text-primary' : 'text-slate-400'}`}>
            <item.icon className={`w-6 h-6 ${item.active ? 'fill-current' : ''}`} />
            <span className="text-[10px] font-medium">{item.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
};

// --- Main Page ---

export default function DashboardPage() {
  const { user, profile, signOut, supabase } = useAuth();
  const router = useRouter();
  const displayName = (profile as any)?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'Scholar';
  
  const handleLogout = async () => {
    await signOut();
    router.push('/login');
  };

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    overallBand: "0.0",
    speakingBand: "0.0",
    writingBand: "0.0",
    lastPractice: null as string | null,
    speakingMetrics: [
        { label: 'Fluency', value: '-', status: 'average' },
        { label: 'Pronunciation', value: '-', status: 'average' },
        { label: 'Vocabulary', value: '-', status: 'average' },
    ],
    writingMetrics: [
        { label: 'Task Response', value: '-', status: 'average' },
        { label: 'Grammar', value: '-', status: 'average' },
        { label: 'Coherence', value: '-', status: 'average' },
    ],
    insights: [] as string[]
  });

  useEffect(() => {
    if (!user) return;

    const fetchData = async () => {
      setLoading(true);
      console.log("Fetching dashboard data for user:", user.id);
      try {
        // Fetch Speaking
        const { data: speakingData } = await supabase
          .from('speaking_submissions')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5);

        // Fetch Writing
        const { data: writingData } = await supabase
          .from('writing_submissions')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5);

        const sData = speakingData || [];
        const wData = writingData || [];
        
        // Last Practice
        let lastDate = null;
        if (sData.length > 0 && wData.length > 0) {
            lastDate = new Date(sData[0].created_at) > new Date(wData[0].created_at) ? sData[0].created_at : wData[0].created_at;
        } else if (sData.length > 0) {
            lastDate = sData[0].created_at;
        } else if (wData.length > 0) {
            lastDate = wData[0].created_at;
        }

        // Averages
        const avgSpeaking = sData.length > 0 
            ? sData.reduce((acc, curr) => acc + Number(curr.overall_band), 0) / sData.length 
            : 0;
        const avgWriting = wData.length > 0 
            ? wData.reduce((acc, curr) => acc + Number(curr.overall_band), 0) / wData.length 
            : 0;
            
        let overall = 0;
        if (avgSpeaking > 0 && avgWriting > 0) overall = (avgSpeaking + avgWriting) / 2;
        else if (avgSpeaking > 0) overall = avgSpeaking;
        else if (avgWriting > 0) overall = avgWriting;

        // Metrics from LATEST submission
        const latestSpeaking = sData[0];
        const latestWriting = wData[0];

        // Insights
        let insights: string[] = [];
        const latestSub = (latestSpeaking && latestWriting) 
            ? (new Date(latestSpeaking.created_at) > new Date(latestWriting.created_at) ? latestSpeaking : latestWriting)
            : (latestSpeaking || latestWriting);
            
        if (latestSub && latestSub.feedback && Array.isArray(latestSub.feedback.improvements)) {
             insights = latestSub.feedback.improvements.slice(0, 2);
        }

        setStats({
            overallBand: overall > 0 ? overall.toFixed(1) : "0.0",
            speakingBand: avgSpeaking > 0 ? avgSpeaking.toFixed(1) : "0.0",
            writingBand: avgWriting > 0 ? avgWriting.toFixed(1) : "0.0",
            lastPractice: lastDate,
            speakingMetrics: latestSpeaking ? [
                { label: 'Fluency', value: String(latestSpeaking.fluency || '-'), status: getStatus(latestSpeaking.fluency) },
                { label: 'Pronunciation', value: String(latestSpeaking.pronunciation || '-'), status: getStatus(latestSpeaking.pronunciation) },
                { label: 'Vocabulary', value: String(latestSpeaking.vocabulary || '-'), status: getStatus(latestSpeaking.vocabulary) },
            ] : [
                { label: 'Fluency', value: '-', status: 'average' },
                { label: 'Pronunciation', value: '-', status: 'average' },
                { label: 'Vocabulary', value: '-', status: 'average' },
            ],
            writingMetrics: latestWriting ? [
                { label: 'Task Response', value: String(latestWriting.task_response || '-'), status: getStatus(latestWriting.task_response) },
                { label: 'Grammar', value: String(latestWriting.grammar_accuracy || '-'), status: getStatus(latestWriting.grammar_accuracy) },
                { label: 'Coherence', value: String(latestWriting.coherence_cohesion || '-'), status: getStatus(latestWriting.coherence_cohesion) },
            ] : [
                { label: 'Task Response', value: '-', status: 'average' },
                { label: 'Grammar', value: '-', status: 'average' },
                { label: 'Coherence', value: '-', status: 'average' },
            ],
            insights
        } as any);

      } catch (e) {
        console.error("Error fetching dashboard data", e);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, supabase]);

  return (
    <div className="min-h-screen bg-slate-50 pb-24 md:pb-12">
      {/* 1. Header */}
      <header className="px-6 pt-12 pb-6 bg-white border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-xl font-bold text-slate-900">Welcome back, {displayName}</h1>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium text-xs">Academic</span>
              <span className="text-slate-400">•</span>
              <span className="text-slate-500">Target: <span className="font-bold text-slate-900">{profile?.target_band || '7.0'}</span></span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/dashboard/history">
              <Button variant="outline" className="hidden md:flex gap-2 h-9 text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-primary">
                <LineChart className="w-4 h-4" />
                History & Analysis
              </Button>
            </Link>

            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold border border-primary/20">
              {displayName[0].toUpperCase()}
            </div>
            
            <button 
              onClick={handleLogout}
              className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6 pt-6">
        
        {/* 2. Hero Progress */}
        <section className="bg-white rounded-4xl p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-transparent via-primary/20 to-transparent" />
          
          <div className="flex flex-col items-center md:items-start text-center md:text-left z-10">
            <h2 className="text-lg font-semibold text-slate-900 mb-1">Overall Band Score</h2>
            <p className="text-slate-500 text-sm mb-4">Based on your recent practice</p>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400 bg-slate-50 px-3 py-1 rounded-full">
              <Calendar className="w-3 h-3" />
              Last practice: {timeAgo(stats.lastPractice)}
            </div>
          </div>

          <div className="z-10">
            <ProgressRing percentage={(Number(stats.overallBand) / 9) * 100} score={stats.overallBand} label={Number(stats.overallBand) > 0 ? "Keep Going!" : "Start Practice"} />
          </div>
        </section>

        {/* 5. Today's Focus (Mobile Priority) */}
        <section className="md:hidden">
          <HabitCard />
        </section>

        {/* 3. Skill Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SkillCard 
            icon={Mic}
            title="Speaking"
            score={stats.speakingBand}
            gradient="bg-gradient-to-br from-blue-50 to-indigo-50/50"
            href="/dashboard/speaking"
            cta="Start Speaking"
            metrics={stats.speakingMetrics as { label: string; value: string; status: 'good' | 'average' | 'improve'; }[]}
          />
          <SkillCard 
            icon={PenTool}
            title="Writing"
            score={stats.writingBand}
            gradient="bg-gradient-to-br from-purple-50 to-pink-50/50"
            href="/dashboard/writing"
            cta="Write Now"
            metrics={stats.writingMetrics as { label: string; value: string; status: 'good' | 'average' | 'improve'; }[]}
          />
        </section>

        {/* 4. AI Feedback & Focus (Desktop) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FeedbackSnapshot insights={stats.insights} />
          <div className="hidden md:block">
            <HabitCard />
          </div>
        </section>

      </main>

      <BottomNav />
    </div>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area 
} from 'recharts';
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  Minus, 
  TrendingUp, 
  Calendar, 
  Mic, 
  PenTool, 
  Zap, 
  ChevronRight, 
  Clock, 
  Lock,
  Sparkles,
  Filter,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

// --- Types ---
type TimeRange = '7d' | '30d' | 'all';
type SkillFilter = 'all' | 'speaking' | 'writing';

interface HistoryItemType {
  id: string;
  type: 'Speaking' | 'Writing';
  subType: string;
  date: string;
  timestamp: Date;
  score: number;
  status: 'improved' | 'stable' | 'needs_work' | 'average'; // Added average as a fallback
}

interface ChartDataPoint {
  date: string;
  speaking: number | null;
  writing: number | null;
  avg: number | null;
  timestamp: number;
}

// --- Components ---

const FilterPill = ({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) => (
  <button
    onClick={onClick}
    className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all ${
      active 
        ? 'bg-primary text-white shadow-sm shadow-primary/30' 
        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
    }`}
  >
    {label}
  </button>
);

const MetricCard = ({ title, value, trend, trendValue, icon: Icon, color }: any) => (
  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden group">
    <div className={`absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity ${color}`}>
      <Icon className="w-16 h-16" />
    </div>
    
    <div className="relative z-10">
      <div className="flex items-center gap-2 mb-3">
        <div className={`p-2 rounded-lg bg-slate-50 ${color.replace('text-', 'text-opacity-80 text-')}`}>
          <Icon className="w-4 h-4" />
        </div>
        <span className="text-slate-500 text-sm font-medium">{title}</span>
      </div>
      
      <div className="flex items-end gap-3">
        <span className="text-3xl font-bold text-slate-900 tracking-tight">{value}</span>
        {trend && (
          <div className={`flex items-center text-xs font-bold mb-1.5 px-1.5 py-0.5 rounded ${
            trend === 'up' ? 'bg-green-50 text-green-600' : 
            trend === 'down' ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-500'
          }`}>
            {trend === 'up' && <ArrowUpRight className="w-3 h-3 mr-0.5" />}
            {trend === 'down' && <ArrowDownRight className="w-3 h-3 mr-0.5" />}
            {trend === 'stable' && <Minus className="w-3 h-3 mr-0.5" />}
            {trendValue}
          </div>
        )}
      </div>
    </div>
  </div>
);

const InsightCard = ({ type, text }: { type: 'positive' | 'warning'; text: string }) => (
  <div className={`p-4 rounded-xl border flex gap-3 ${
    type === 'positive' 
      ? 'bg-blue-50/50 border-blue-100' 
      : 'bg-amber-50/50 border-amber-100'
  }`}>
    <div className={`mt-0.5 shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${
      type === 'positive' ? 'bg-blue-100 text-blue-600' : 'bg-amber-100 text-amber-600'
    }`}>
      <Sparkles className="w-3 h-3" />
    </div>
    <p className="text-sm text-slate-700 leading-relaxed font-medium">{text}</p>
  </div>
);

const HistoryItem = ({ item }: { item: HistoryItemType }) => {
  const router = useRouter();
  
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'improved': return 'bg-green-50 text-green-700 border-green-100';
      case 'needs_work': return 'bg-red-50 text-red-700 border-red-100';
      case 'stable': return 'bg-blue-50 text-blue-700 border-blue-100';
      default: return 'bg-slate-50 text-slate-600 border-slate-100';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'improved': return <TrendingUp className="w-3 h-3" />;
      case 'needs_work': return <ArrowDownRight className="w-3 h-3" />;
      case 'stable': return <Minus className="w-3 h-3" />;
      default: return <Minus className="w-3 h-3" />;
    }
  };

  const handleClick = () => {
    // Navigate to feedback page
    const typeParam = item.type.toLowerCase();
    router.push(`/feedback?id=${item.id}&type=${typeParam}`);
  };

  return (
    <div 
      onClick={handleClick}
      className="group flex items-center justify-between p-4 bg-white hover:bg-slate-50 rounded-2xl border border-slate-100 transition-all cursor-pointer"
    >
      <div className="flex items-center gap-4">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold ${
          item.score >= 7.0 ? 'bg-green-100 text-green-700' :
          item.score >= 6.0 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
        }`}>
          {item.score.toFixed(1)}
        </div>
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="font-semibold text-slate-900">{item.type}</span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs font-medium text-slate-500">{item.subType}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Clock className="w-3 h-3" />
            {item.date}
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-3">
        <div className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${getStatusColor(item.status)}`}>
          {getStatusIcon(item.status)}
          <span className="capitalize">{item.status.replace('_', ' ')}</span>
        </div>
        <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 transition-colors" />
      </div>
    </div>
  );
};

const SkillBar = ({ label, score, prevScore }: { label: string, score: number, prevScore?: number }) => (
  <div className="mb-4 last:mb-0">
    <div className="flex justify-between items-end mb-1.5">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-400">Target: 7.5</span>
        <span className="text-sm font-bold text-slate-900">{score.toFixed(1)}</span>
      </div>
    </div>
    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
      <div 
        className={`h-full rounded-full transition-all duration-1000 ${
          score >= 7.0 ? 'bg-green-500' : score >= 6.0 ? 'bg-yellow-500' : 'bg-red-500'
        }`}
        style={{ width: `${(score / 9) * 100}%` }}
      />
    </div>
    {prevScore !== undefined && (
      <div className={`mt-1 flex items-center gap-1 text-xs font-medium ${
        score >= prevScore ? 'text-green-600' : 'text-red-600'
      }`}>
        {score >= prevScore ? <TrendingUp className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
        <span>{score >= prevScore ? '+' : ''}{Number(score - prevScore).toFixed(1)} from last week</span>
      </div>
    )}
  </div>
);

export default function HistoryPage() {
  const { user, supabase } = useAuth();
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [skillFilter, setSkillFilter] = useState<SkillFilter>('all');
  const [chartMetric, setChartMetric] = useState<'avg' | 'speaking' | 'writing'>('avg');
  
  const [loading, setLoading] = useState(true);
  const [historyItems, setHistoryItems] = useState<HistoryItemType[]>([]);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [stats, setStats] = useState({
    avgScore: 0,
    totalTests: 0,
    streak: 0,
    speakingAvg: 0,
    writingAvg: 0,
    speakingPrev: 0,
    writingPrev: 0
  });

  useEffect(() => {
    if (!user) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch Speaking Submissions
        const { data: speakingData, error: sError } = await supabase
          .from('speaking_submissions')
          .select('id, created_at, overall_band')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        
        if (sError) throw sError;

        // Fetch Writing Submissions
        const { data: writingData, error: wError } = await supabase
          .from('writing_submissions')
          .select('id, created_at, overall_band')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
          
        if (wError) throw wError;

        // Process Data
        const allItems: HistoryItemType[] = [];

        // Helper to format date
        const formatDate = (dateString: string) => {
          const date = new Date(dateString);
          return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric' }).format(date);
        };

        // Process Speaking
        speakingData?.forEach((item, index) => {
          const prevScore = speakingData[index + 1]?.overall_band;
          let status: HistoryItemType['status'] = 'stable';
          if (prevScore) {
            if (Number(item.overall_band) > Number(prevScore)) status = 'improved';
            else if (Number(item.overall_band) < Number(prevScore)) status = 'needs_work';
          }

          allItems.push({
            id: item.id,
            type: 'Speaking',
            subType: 'Practice', // Could be more specific if we had the data
            date: formatDate(item.created_at),
            timestamp: new Date(item.created_at),
            score: item.overall_band,
            status
          });
        });

        // Process Writing
        writingData?.forEach((item, index) => {
          const prevScore = writingData[index + 1]?.overall_band;
          let status: HistoryItemType['status'] = 'stable';
          if (prevScore) {
            if (item.overall_band > prevScore) status = 'improved';
            else if (item.overall_band < prevScore) status = 'needs_work';
          }

          allItems.push({
            id: item.id,
            type: 'Writing',
            subType: 'Practice',
            date: formatDate(item.created_at),
            timestamp: new Date(item.created_at),
            score: item.overall_band,
            status
          });
        });

        // Sort by date desc
        allItems.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
        setHistoryItems(allItems);

        // Calculate Stats
        const totalTests = allItems.length;
        const avgScore = totalTests > 0 
          ? allItems.reduce((acc, curr) => acc + curr.score, 0) / totalTests 
          : 0;

        const sScores = speakingData?.map(s => Number(s.overall_band)) || [];
        const wScores = writingData?.map(w => Number(w.overall_band)) || [];
        
        const sAvg = sScores.length > 0 ? sScores.reduce((a, b) => a + b, 0) / sScores.length : 0;
        const wAvg = wScores.length > 0 ? wScores.reduce((a, b) => a + b, 0) / wScores.length : 0;

        // Calculate trends (comparing last 5 vs previous 5, roughly)
        // Or simpler: Current Avg vs Avg excluding last one? 
        // Let's do: Avg of last 3 vs Avg of 3 before that
        const getTrend = (scores: number[]) => {
          if (scores.length < 2) return 0; // Not enough data
          // Simple prev score for skill bar
          return scores[1] || 0; 
        };

        setStats({
          avgScore,
          totalTests,
          streak: 0, // Need a proper streak calc logic, skipping for now or assume 0
          speakingAvg: sAvg,
          writingAvg: wAvg,
          speakingPrev: getTrend(sScores),
          writingPrev: getTrend(wScores)
        });

        // Prepare Chart Data (Group by Day)
        const dayMap = new Map<string, { speaking: number[], writing: number[], timestamp: number }>();
        
        allItems.forEach(item => {
          const dayKey = item.timestamp.toLocaleDateString('en-US', { weekday: 'short' }); // Mon, Tue...
          // Note: grouping by weekday name only works for a week. 
          // For real history, we should use full date keys, but display simplified labels.
          // Let's use ISO date string for grouping key to be correct.
          const dateKey = item.timestamp.toISOString().split('T')[0];
          const displayLabel = item.timestamp.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          
          if (!dayMap.has(dateKey)) {
            dayMap.set(dateKey, { speaking: [], writing: [], timestamp: item.timestamp.getTime() });
          }
          const entry = dayMap.get(dateKey)!;
          if (item.type === 'Speaking') entry.speaking.push(item.score);
          else entry.writing.push(item.score);
        });

        const chartPoints: ChartDataPoint[] = Array.from(dayMap.entries()).map(([key, val]) => {
          const sAvgDay = val.speaking.length ? val.speaking.reduce((a, b) => a + b, 0) / val.speaking.length : null;
          const wAvgDay = val.writing.length ? val.writing.reduce((a, b) => a + b, 0) / val.writing.length : null;
          
          let dayAvg = null;
          if (sAvgDay !== null && wAvgDay !== null) dayAvg = (sAvgDay + wAvgDay) / 2;
          else if (sAvgDay !== null) dayAvg = sAvgDay;
          else if (wAvgDay !== null) dayAvg = wAvgDay;

          return {
            date: new Date(val.timestamp).toLocaleDateString('en-US', { weekday: 'short' }), // Simplified for chart
            fullDate: key,
            speaking: sAvgDay,
            writing: wAvgDay,
            avg: dayAvg,
            timestamp: val.timestamp
          };
        }).sort((a, b) => a.timestamp - b.timestamp); // Ascending for chart

        // Limit chart to last 7 items for cleaner view if too many
        // Or implement the time range filter properly.
        // For now, let's take last 7 distinct days
        setChartData(chartPoints.slice(-7));

      } catch (err) {
        console.error("Error loading history:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, supabase]);

  // Filter logic
  const filteredHistory = historyItems.filter(item => {
    if (skillFilter === 'all') return true;
    return item.type.toLowerCase() === skillFilter;
  });

  // if (loading) {
  //   return (
  //     <div className="min-h-screen bg-slate-50 p-6 flex items-center justify-center">
  //       <Loader2 className="w-8 h-8 text-primary animate-spin" />
  //     </div>
  //   );
  // }

  const isEmpty = historyItems.length === 0;

  if (!loading && isEmpty) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex flex-col items-center justify-center text-center">
        <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center text-blue-500 mb-6">
          <TrendingUp className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">No History Yet</h2>
        <p className="text-slate-500 max-w-md mb-8">
          Start your first practice test to see your performance metrics and track your progress over time.
        </p>
        <div className="flex gap-4">
          <Link href="/dashboard/speaking">
            <Button>Start Speaking</Button>
          </Link>
          <Link href="/dashboard/writing">
            <Button variant="outline">Start Writing</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 pb-20">
      <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-6">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Performance History</h1>
            <p className="text-slate-500 text-sm">Track your progress and analyze your scores</p>
          </div>
          
          <div className="flex items-center gap-2 bg-white p-1 rounded-full border border-slate-200 shadow-sm">
            {(['7d', '30d', 'all'] as TimeRange[]).map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-all ${
                  timeRange === range 
                    ? 'bg-slate-900 text-white shadow-md' 
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {range === 'all' ? 'All Time' : `Last ${range.replace('d', ' Days')}`}
              </button>
            ))}
          </div>
        </div>

        {/* Metrics Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <MetricCard 
            title="Average Score" 
            value={stats.avgScore.toFixed(1)} 
            trend="up" 
            trendValue="+0.5" 
            icon={TrendingUp} 
            color="text-blue-600" 
          />
          <MetricCard 
            title="Tests Taken" 
            value={stats.totalTests} 
            trend="stable" 
            trendValue="+2" 
            icon={Calendar} 
            color="text-indigo-600" 
          />
          <MetricCard 
            title="Practice Streak" 
            value={`${stats.streak} Days`} 
            trend="up" 
            trendValue="+1" 
            icon={Zap} 
            color="text-amber-600" 
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Chart Section */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="p-6 border-slate-100 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="font-bold text-slate-900">Score Trends</h3>
                  <p className="text-xs text-slate-500">Your performance over time</p>
                </div>
                <div className="flex gap-2">
                  <FilterPill active={chartMetric === 'avg'} label="Average" onClick={() => setChartMetric('avg')} />
                  <FilterPill active={chartMetric === 'speaking'} label="Speaking" onClick={() => setChartMetric('speaking')} />
                  <FilterPill active={chartMetric === 'writing'} label="Writing" onClick={() => setChartMetric('writing')} />
                </div>
              </div>

              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="date" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: '#94a3b8', fontSize: 12 }} 
                      dy={10}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: '#94a3b8', fontSize: 12 }} 
                      domain={[0, 9]} 
                      ticks={[0, 3, 6, 9]}
                    />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey={chartMetric} 
                      stroke="#4F46E5" 
                      strokeWidth={3}
                      fillOpacity={1} 
                      fill="url(#colorScore)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Recent History List */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-900">Recent Activity</h3>
                <div className="flex gap-2">
                  <FilterPill active={skillFilter === 'all'} label="All" onClick={() => setSkillFilter('all')} />
                  <FilterPill active={skillFilter === 'speaking'} label="Speaking" onClick={() => setSkillFilter('speaking')} />
                  <FilterPill active={skillFilter === 'writing'} label="Writing" onClick={() => setSkillFilter('writing')} />
                </div>
              </div>
              
              <div className="space-y-3">
                {filteredHistory.map((item) => (
                  <HistoryItem key={item.id} item={item} />
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Skill Breakdown */}
            <Card className="p-6 border-slate-100 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-6">Skill Breakdown</h3>
              <div className="space-y-6">
                <SkillBar 
                    label="Speaking" 
                    score={stats.speakingAvg} 
                    prevScore={stats.speakingPrev}
                />
                <SkillBar 
                    label="Writing" 
                    score={stats.writingAvg} 
                    prevScore={stats.writingPrev}
                />
              </div>
            </Card>

            {/* AI Insights */}
            <Card className="p-6 border-slate-100 shadow-sm bg-gradient-to-br from-indigo-900 to-slate-900 text-white overflow-hidden relative">
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-4">
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  <h3 className="font-bold text-lg">AI Insights</h3>
                </div>
                <div className="space-y-3">
                   {/* Placeholder insights - could be dynamic based on latest feedback */}
                  <div className="p-3 bg-white/10 backdrop-blur-sm rounded-lg border border-white/10 text-sm leading-relaxed text-slate-200">
                    Your speaking fluency has improved by 0.5 bands this week. Great job maintaining flow!
                  </div>
                  <div className="p-3 bg-white/10 backdrop-blur-sm rounded-lg border border-white/10 text-sm leading-relaxed text-slate-200">
                    Focus on complex sentence structures in Writing Task 2 to reach Band 7.5.
                  </div>
                </div>
                <Button className="w-full mt-6 bg-white text-indigo-900 hover:bg-slate-100 border-none">
                  View Detailed Analysis
                </Button>
              </div>
              
              {/* Decorative bg elements */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500 rounded-full blur-3xl opacity-20 -mr-16 -mt-16" />
              <div className="absolute bottom-0 left-0 w-40 h-40 bg-purple-500 rounded-full blur-3xl opacity-20 -ml-10 -mb-10" />
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

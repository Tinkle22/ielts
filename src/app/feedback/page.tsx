/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Loader2, CheckCircle, AlertTriangle, ChevronDown, ChevronUp, MessageSquare, X } from 'lucide-react';
import Link from 'next/link';
import { StudyShell } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';

interface Annotation {
  text: string;
  type: 'grammar' | 'vocabulary' | 'coherence' | 'task_response' | 'pronunciation' | 'fluency';
  suggestion: string;
  explanation: string;
}

interface EvaluationResult {
  overall_band: number;
  task_response?: number; // Writing
  fluency?: number; // Speaking
  coherence_cohesion?: number; // Writing
  pronunciation?: number; // Speaking
  lexical_resource?: number; // Writing
  grammar_accuracy?: number; // Writing
  grammar?: number; // Speaking
  vocabulary?: number; // Speaking
  strengths: string[];
  improvements: string[];
  band_7_sample?: string; // Optional for speaking
  annotations?: Annotation[];
}

function FeedbackContent() {
  const searchParams = useSearchParams();
  const submissionId = searchParams.get('id');
  const type = searchParams.get('type') || 'writing'; // 'writing' or 'speaking'
  const router = useRouter();
  const { user, loading: authLoading, supabase } = useAuth();
  
  const [result, setResult] = useState<EvaluationResult | null>(null);
  const [content, setContent] = useState<string>(''); // Essay text or Transcript
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSample, setShowSample] = useState(false);
  
  // Interaction state
  const [selectedAnnotation, setSelectedAnnotation] = useState<Annotation | null>(null);

  useEffect(() => {
    // Wait for auth to initialize
    if (authLoading) return;

    if (!user) {
      // If auth finished and no user, redirect to login
      // But we might want to check if the submission is public? 
      // Assuming private:
      router.push('/login');
      return;
    }

    if (!submissionId) {
      router.push('/dashboard');
      return;
    }

    const fetchResult = async () => {
      console.log('Fetching feedback for:', submissionId, type);
      try {
        const table = type === 'speaking' ? 'speaking_submissions' : 'writing_submissions';
        const contentField = type === 'speaking' ? 'transcript' : 'essay';

        const { data, error } = await supabase
          .from(table)
          .select(`feedback, ${contentField}`)
          .eq('id', submissionId)
          .single();

        if (error) {
           console.error('Supabase fetch error:', error);
           throw error;
        }

        if (data && data.feedback) {
          setResult(data.feedback as EvaluationResult);
          setContent(type === 'speaking' ? (data as any).transcript : (data as any).essay);
        } else {
          throw new Error('Feedback data not found');
        }
      } catch (err: any) {
        console.error('Error fetching feedback:', err);
        setError('Failed to load feedback. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchResult();
  }, [submissionId, type, user, authLoading, supabase]);

  const getScoreColor = (score: number) => {
    if (score >= 7.0) return 'text-green-600 bg-green-50 border-green-200';
    if (score >= 6.0) return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    return 'text-red-600 bg-red-50 border-red-200';
  };

  const getAnnotationColor = (type: string) => {
    switch (type) {
      case 'grammar': return 'bg-red-100 text-red-800 border-red-200 decoration-red-400';
      case 'vocabulary': return 'bg-blue-100 text-blue-800 border-blue-200 decoration-blue-400';
      case 'coherence': return 'bg-amber-100 text-amber-800 border-amber-200 decoration-amber-400';
      case 'task_response': return 'bg-purple-100 text-purple-800 border-purple-200 decoration-purple-400';
      case 'pronunciation': return 'bg-pink-100 text-pink-800 border-pink-200 decoration-pink-400';
      case 'fluency': return 'bg-cyan-100 text-cyan-800 border-cyan-200 decoration-cyan-400';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };


  const renderAnnotatedContent = () => {
    if (!content || !result?.annotations) return <p className="whitespace-pre-wrap text-slate-700 leading-relaxed">{content}</p>;

    let lastIndex = 0;
    const segments = [];
    
    // Create renderable segments
    // 1. Find start/end indices for all annotations
    const matches = result.annotations
      .map(ann => {
        const index = content.indexOf(ann.text);
        return index !== -1 ? { ...ann, start: index, end: index + ann.text.length } : null;
      })
      .filter(Boolean) as (Annotation & { start: number; end: number })[];

    // 2. Sort by start position
    matches.sort((a, b) => a.start - b.start);

    // 3. Build segments avoiding overlaps (simple approach: skip if overlaps)
    const validMatches: typeof matches = [];
    let currentEnd = 0;
    
    matches.forEach(match => {
      if (match.start >= currentEnd) {
        validMatches.push(match);
        currentEnd = match.end;
      }
    });

    // 4. Construct JSX
    validMatches.forEach((match, i) => {
      // Text before match
      if (match.start > lastIndex) {
        segments.push(
          <span key={`text-${i}`}>{content.slice(lastIndex, match.start)}</span>
        );
      }

      // Match
      segments.push(
        <span
          key={`match-${i}`}
          onClick={() => setSelectedAnnotation(match)}
          className={`cursor-pointer border-b-2 px-0.5 rounded transition-colors ${getAnnotationColor(match.type)} hover:brightness-95`}
        >
          {content.slice(match.start, match.end)}
        </span>
      );

      lastIndex = match.end;
    });

    // Remaining text
    if (lastIndex < content.length) {
      segments.push(<span key="text-end">{content.slice(lastIndex)}</span>);
    }

    return (
      <div className="prose prose-slate max-w-none text-base leading-relaxed whitespace-pre-wrap">
        {segments}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !result) {
    return (
      <StudyShell title="Evaluation" subtitle="Could not load report" backHref="/dashboard">
        <div className="surface-card p-8 text-center">
          <p className="mb-4 text-rose-600">{error || 'Something went wrong'}</p>
          <Link href="/dashboard">
            <Button>Back to dashboard</Button>
          </Link>
        </div>
      </StudyShell>
    );
  }

  return (
    <StudyShell
      title="Evaluation result"
      subtitle={type === 'speaking' ? 'Speaking test' : 'Writing Task 2'}
      backHref="/dashboard"
      width="default"
    >
      <div className="animate-fade-in-up space-y-6">
        <div className="surface-card p-8 text-center">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Overall band score</p>
          <div className={`mb-3 text-6xl font-semibold tracking-tight ${
            result.overall_band >= 7.0 ? 'text-emerald-600' :
            result.overall_band >= 6.0 ? 'text-amber-600' : 'text-rose-600'
          }`}>
            {result.overall_band}
          </div>
          <Badge tone={result.overall_band >= 7 ? 'success' : result.overall_band >= 6 ? 'warning' : 'danger'}>
            {type === 'speaking' ? 'Speaking test' : 'Task 2 essay'}
          </Badge>
        </div>

        {/* Criteria Breakdown */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {type === 'writing' ? (
            <>
              <Card className={`p-4 text-center border ${getScoreColor(result.task_response || 0)}`}>
                <div className="text-3xl font-bold mb-1">{result.task_response}</div>
                <div className="text-xs font-medium opacity-80">Task Response</div>
              </Card>
              <Card className={`p-4 text-center border ${getScoreColor(result.coherence_cohesion || 0)}`}>
                <div className="text-3xl font-bold mb-1">{result.coherence_cohesion}</div>
                <div className="text-xs font-medium opacity-80">Coherence</div>
              </Card>
              <Card className={`p-4 text-center border ${getScoreColor(result.lexical_resource || 0)}`}>
                <div className="text-3xl font-bold mb-1">{result.lexical_resource}</div>
                <div className="text-xs font-medium opacity-80">Lexical</div>
              </Card>
              <Card className={`p-4 text-center border ${getScoreColor(result.grammar_accuracy || 0)}`}>
                <div className="text-3xl font-bold mb-1">{result.grammar_accuracy}</div>
                <div className="text-xs font-medium opacity-80">Grammar</div>
              </Card>
            </>
          ) : (
            <>
              <Card className={`p-4 text-center border ${getScoreColor(result.fluency || 0)}`}>
                <div className="text-3xl font-bold mb-1">{result.fluency}</div>
                <div className="text-xs font-medium opacity-80">Fluency</div>
              </Card>
              <Card className={`p-4 text-center border ${getScoreColor(result.pronunciation || 0)}`}>
                <div className="text-3xl font-bold mb-1">{result.pronunciation}</div>
                <div className="text-xs font-medium opacity-80">Pronunciation</div>
              </Card>
              <Card className={`p-4 text-center border ${getScoreColor(result.vocabulary || 0)}`}>
                <div className="text-3xl font-bold mb-1">{result.vocabulary}</div>
                <div className="text-xs font-medium opacity-80">Vocabulary</div>
              </Card>
              <Card className={`p-4 text-center border ${getScoreColor(result.grammar || 0)}`}>
                <div className="text-3xl font-bold mb-1">{result.grammar}</div>
                <div className="text-xs font-medium opacity-80">Grammar</div>
              </Card>
            </>
          )}
        </div>

        {/* Annotated Content Section */}
        <div className="surface-card relative p-6">
            <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-primary" />
                {type === 'speaking' ? 'Transcript & Feedback' : 'Essay & Feedback'}
            </h3>
            <p className="text-sm text-slate-500 mb-6">
                {result.annotations && result.annotations.length > 0 
                  ? "Click on the highlighted text to see specific feedback."
                  : "Review your full response below."}
            </p>
            
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                {renderAnnotatedContent()}
            </div>

            {/* Floating Annotation Card */}
            {selectedAnnotation && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm md:absolute md:inset-auto md:top-20 md:right-6 md:w-80 md:bg-white md:shadow-xl md:border md:border-slate-200 md:rounded-xl md:block"
                       onClick={() => setSelectedAnnotation(null)}
                  >
                      <div 
                          className="bg-white w-full max-w-sm p-5 rounded-2xl shadow-2xl md:shadow-none md:border-0"
                          onClick={e => e.stopPropagation()}
                      >
                          <div className="flex justify-between items-start mb-3">
                              <span className={`text-xs font-bold px-2 py-1 rounded-full uppercase tracking-wide ${getAnnotationColor(selectedAnnotation.type)}`}>
                                  {selectedAnnotation.type.replace('_', ' ')}
                              </span>
                              <button onClick={() => setSelectedAnnotation(null)} className="text-slate-400 hover:text-slate-600">
                                  <X className="w-5 h-5" />
                              </button>
                          </div>
                          <div className="mb-3">
                              <div className="text-xs text-slate-500 mb-1">You said/wrote:</div>
                              <div className="font-medium text-slate-800 bg-slate-50 p-2 rounded border border-slate-100">
                                  "{selectedAnnotation.text}"
                              </div>
                          </div>
                          <div className="mb-3">
                              <div className="text-xs text-slate-500 mb-1">Suggestion:</div>
                              <div className="text-green-700 font-medium">
                                  {selectedAnnotation.suggestion}
                              </div>
                          </div>
                          <div>
                              <div className="text-xs text-slate-500 mb-1">Explanation:</div>
                              <div className="text-sm text-slate-600 leading-relaxed">
                                  {selectedAnnotation.explanation}
                              </div>
                          </div>
                      </div>
                  </div>
              )}
          </div>

        {/* Detailed Lists */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="surface-card border-emerald-100 p-6">
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-emerald-700">
              <CheckCircle className="w-5 h-5" />
              Strengths
            </h3>
            <ul className="space-y-3">
              {result.strengths.map((item, i) => (
                <li key={i} className="flex gap-3 text-sm text-slate-700 leading-relaxed">
                  <span className="text-green-500 font-bold">•</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="surface-card border-amber-100 p-6">
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-amber-700">
              <AlertTriangle className="w-5 h-5" />
              Improvements
            </h3>
            <ul className="space-y-3">
              {result.improvements.map((item, i) => (
                <li key={i} className="flex gap-3 text-sm text-slate-700 leading-relaxed">
                  <span className="text-amber-500 font-bold">•</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Sample Answer (Only for writing for now, or if speaking has it) */}
        {result.band_7_sample && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <button 
              onClick={() => setShowSample(!showSample)}
              className="w-full flex items-center justify-between p-6 hover:bg-slate-50 transition-colors"
            >
              <span className="font-bold text-slate-900">View Band 7+ Sample Answer</span>
              {showSample ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
            </button>
            
            {showSample && (
              <div className="p-6 pt-0 border-t border-slate-100 bg-slate-50/50">
                <div className="prose prose-slate text-sm max-w-none mt-4 whitespace-pre-wrap leading-relaxed text-slate-700">
                  {result.band_7_sample}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="pb-8 pt-2">
            <Link href={type === 'speaking' ? "/dashboard/speaking" : "/writing"}>
                <Button variant="secondary" fullWidth className="h-12">
                    {type === 'speaking' ? "Practice another topic" : "Practice another essay"}
                </Button>
            </Link>
        </div>
      </div>
    </StudyShell>
  );
}

export default function FeedbackPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    }>
      <FeedbackContent />
    </Suspense>
  );
}

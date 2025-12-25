/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Loader2, CheckCircle, AlertTriangle, ChevronDown, ChevronUp, ArrowLeft, MessageSquare, X } from 'lucide-react';
import Link from 'next/link';

interface Annotation {
  text: string;
  type: 'grammar' | 'vocabulary' | 'coherence' | 'task_response';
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
  const { user, loading: authLoading } = useAuth();
  
  // Memoize supabase client or rely on AuthContext if exposed, 
  // but since we need data fetching, we can use a local client 
  // ensuring we wait for authLoading first.
  const [supabase] = useState(() => createClient());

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submissionId, type, user, authLoading]);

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
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4">
        <div className="text-red-500 mb-4">{error || 'Something went wrong'}</div>
        <Link href="/dashboard">
          <Button>Back to Dashboard</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 pb-20">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="flex items-center gap-4 pt-4 mb-6">
          <Link href="/dashboard" className="p-2 hover:bg-slate-100 rounded-full transition-colors">
            <ArrowLeft className="w-6 h-6 text-slate-600" />
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">Evaluation Result</h1>
        </header>

        {/* Overall Band Score */}
        <div className="bg-white rounded-3xl p-8 text-center shadow-sm border border-slate-100">
          <div className="text-slate-500 font-medium mb-2 uppercase tracking-wide text-sm">Overall Band Score</div>
          <div className={`text-6xl font-bold mb-2 ${
            result.overall_band >= 7.0 ? 'text-green-600' : 
            result.overall_band >= 6.0 ? 'text-yellow-600' : 'text-red-600'
          }`}>
            {result.overall_band}
          </div>
          <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-sm font-medium">
            {type === 'speaking' ? 'Speaking Test' : 'Task 2 Essay'}
          </div>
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

        {/* Annotated Content Section (Only show if annotations exist) */}
        {result.annotations && result.annotations.length > 0 && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative">
              <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-primary" />
                  Detailed Feedback
              </h3>
              <p className="text-sm text-slate-500 mb-6">
                  Click on the highlighted text to see specific feedback.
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
        )}

        {/* Detailed Lists */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-green-100 shadow-sm">
            <h3 className="flex items-center gap-2 font-bold text-green-700 mb-4">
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

          <div className="bg-white p-6 rounded-2xl border border-amber-100 shadow-sm">
            <h3 className="flex items-center gap-2 font-bold text-amber-700 mb-4">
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
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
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

        <div className="pt-4 pb-8">
            <Link href={type === 'speaking' ? "/speaking" : "/writing"}>
                <Button variant="secondary" fullWidth className="h-12 border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900">
                    {type === 'speaking' ? "Practice Another Topic" : "Practice Another Essay"}
                </Button>
            </Link>
        </div>
      </div>
    </div>
  );
}

export default function FeedbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    }>
      <FeedbackContent />
    </Suspense>
  );
}

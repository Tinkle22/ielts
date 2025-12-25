/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useRef, useEffect, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Mic, Square, AlertCircle, Play, Send, Volume2, ArrowRight, MessageCircle } from 'lucide-react';
import { CtaButton } from '@/components/ui/CtaButton';
import { SPEAKING_PART_3_TOPICS } from '@/lib/constants';
import { useTTS } from '@/hooks/useTTS';

type Stage = 'idle' | 'intro' | 'asking' | 'recording' | 'processing' | 'completed';

function SpeakingPart3Content() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const topicIndex = parseInt(searchParams.get('q') || '0');
  const topic = SPEAKING_PART_3_TOPICS[topicIndex] || SPEAKING_PART_3_TOPICS[0];
  const isCustom = topicIndex === SPEAKING_PART_3_TOPICS.length - 1;

  // State
  const [stage, setStage] = useState<Stage>('idle');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sessionTranscripts, setSessionTranscripts] = useState<{question: string, answer: string}[]>([]);
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [feedbackData, setFeedbackData] = useState<any>(null);
  
  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  // Hooks
  const { speak, cancel, isSpeaking } = useTTS();

  useEffect(() => {
    return () => {
      cancel();
    };
  }, [cancel]);

  const questions = topic.questions;

  // --- Interaction Logic ---

  const startSession = () => {
    setStage('intro');
    speak(
      `Now we're going to move on to Part 3. We've been talking about general topics, and I'd like to ask you some more questions related to this. Let's consider ${topic.title} first.`,
      () => {
        askQuestion(0);
      }
    );
  };

  const askQuestion = (index: number) => {
    if (index >= questions.length) {
      finishTest();
      return;
    }
    
    setStage('asking');
    setCurrentQuestionIndex(index);
    setAudioBlob(null);
    
    // Add a small delay for natural flow
    setTimeout(() => {
        speak(questions[index], () => {
            setStage('recording');
        });
    }, 500);
  };

  const finishTest = () => {
    setStage('completed');
    speak("Thank you. That is the end of the speaking test.");
  };

  const handleAnswerSubmit = async () => {
      if (!audioBlob) return;
      
      setStage('processing');
      
      const formData = new FormData();
      formData.append('audio', audioBlob, 'part3.webm');
      formData.append('targetBand', profile?.target_band || '7.0');
      formData.append('topic', questions[currentQuestionIndex]); 
      formData.append('part', '3');

      try {
          const response = await fetch('/api/speaking/evaluate', {
              method: 'POST',
              body: formData,
          });
          
          const data = await response.json();
          if (!response.ok) throw new Error(data.error);
          
          setSessionTranscripts(prev => [...prev, {
              question: questions[currentQuestionIndex],
              answer: data.transcript
          }]);
          setEvaluations(prev => [...prev, data.evaluation]);
          setFeedbackData(data); 
          
          setAudioBlob(null);
          
          // Next
          askQuestion(currentQuestionIndex + 1);
          
      } catch (err: any) {
          console.error(err);
          setError(err.message);
          setStage('recording'); // retry
      }
  };


  // --- Recording ---

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setError(null);
    } catch (err) {
      setError('Microphone access denied');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // --- Render Helpers ---

  const renderContent = () => {
    if (stage === 'completed') {
        return (
            <div className="max-w-2xl mx-auto space-y-6">
                <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 text-center space-y-4">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto text-green-600 mb-4">
                        <MessageCircle className="w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900">Session Completed</h2>
                    <p className="text-slate-600">
                        You have completed Part 3. Here is a summary of your performance.
                    </p>
                    
                    <div className="text-left space-y-4 mt-8">
                        {evaluations.map((evalItem, idx) => (
                            <div key={idx} className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                <p className="font-medium text-slate-900 text-sm mb-2">{sessionTranscripts[idx]?.question}</p>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="text-xs font-bold px-2 py-1 bg-blue-100 text-blue-700 rounded">
                                        Band {evalItem?.overall_score || '?'}
                                    </span>
                                </div>
                                <p className="text-sm text-slate-600 italic">"{sessionTranscripts[idx]?.answer}"</p>
                            </div>
                        ))}
                    </div>

                    <div className="pt-6 flex gap-3 justify-center">
                        <CtaButton onClick={() => router.push('/dashboard/speaking')}>
                            Back to Dashboard
                        </CtaButton>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto space-y-8">
            {/* Examiner Avatar/Visual */}
            <div className="flex flex-col items-center gap-4">
                <div className={`w-32 h-32 rounded-full border-4 flex items-center justify-center relative overflow-hidden transition-all ${
                    isSpeaking ? 'border-primary shadow-lg scale-105' : 'border-slate-200'
                }`}>
                    <div className="absolute inset-0 bg-slate-100 animate-pulse opacity-50"></div>
                    <span className="relative z-10 text-4xl">👩‍🏫</span>
                    
                    {isSpeaking && (
                        <div className="absolute bottom-2 right-2 w-6 h-6 bg-primary rounded-full flex items-center justify-center animate-bounce">
                           <Volume2 className="w-3 h-3 text-white" />
                        </div>
                    )}
                </div>
                
                <div className="text-center space-y-2">
                    <h2 className="text-xl font-bold text-slate-900">Examiner</h2>
                    <p className="text-slate-500 h-6">
                        {isSpeaking ? 'Speaking...' : stage === 'recording' ? 'Listening...' : stage === 'processing' ? 'Evaluating...' : 'Waiting...'}
                    </p>
                </div>
            </div>

            {/* Status Display */}
            {stage === 'idle' && (
                <div className="text-center space-y-6">
                    <p className="text-lg text-slate-600">
                        In this part, we will discuss {topic.title} in more detail.
                    </p>
                    <CtaButton onClick={startSession} size="large" showArrow>
                        Start Part 3
                    </CtaButton>
                </div>
            )}

            {stage === 'asking' && (
                <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100 text-center animate-in fade-in slide-in-from-bottom-4">
                    <p className="text-blue-800 font-medium">Listening to question...</p>
                </div>
            )}

            {(stage === 'recording' || stage === 'processing') && (
                <div className="space-y-6">
                    <div className="bg-white p-8 rounded-2xl shadow-lg border border-slate-100 text-center space-y-6">
                        <h3 className="text-lg font-medium text-slate-900">
                            {stage === 'processing' ? 'Processing your answer...' : 'Your turn to speak'}
                        </h3>
                        
                        {stage === 'processing' ? (
                            <div className="flex justify-center py-8">
                                <Loader2 className="w-12 h-12 text-primary animate-spin" />
                            </div>
                        ) : (
                            <>
                                {/* Visualizer placeholder */}
                                <div className="h-16 flex items-center justify-center gap-1">
                                    {[1,2,3,4,5].map(i => (
                                        <div key={i} className={`w-2 bg-primary rounded-full transition-all duration-100 ${
                                            isRecording ? 'animate-pulse' : 'h-2'
                                        }`} style={{ height: isRecording ? `${Math.random() * 40 + 10}px` : '8px' }}></div>
                                    ))}
                                </div>

                                <div className="flex justify-center gap-4">
                                    {!isRecording && !audioBlob && (
                                        <button
                                            onClick={startRecording}
                                            className="w-16 h-16 bg-red-500 rounded-full flex items-center justify-center text-white hover:bg-red-600 transition-colors shadow-lg hover:shadow-red-500/30 hover:scale-105 active:scale-95"
                                        >
                                            <Mic className="w-8 h-8" />
                                        </button>
                                    )}

                                    {isRecording && (
                                        <button
                                            onClick={stopRecording}
                                            className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center text-white hover:bg-slate-800 transition-colors shadow-lg hover:scale-105 active:scale-95"
                                        >
                                            <Square className="w-6 h-6 fill-current" />
                                        </button>
                                    )}

                                    {audioBlob && !isRecording && (
                                        <div className="flex gap-3">
                                            <button
                                                onClick={() => {
                                                    setAudioBlob(null);
                                                    startRecording();
                                                }}
                                                className="px-6 py-3 rounded-xl border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 transition-colors"
                                            >
                                                Retry
                                            </button>
                                            <button
                                                onClick={handleAnswerSubmit}
                                                className="px-6 py-3 rounded-xl bg-primary text-white font-medium hover:bg-primary/90 transition-colors flex items-center gap-2 shadow-lg shadow-primary/25"
                                            >
                                                Submit Answer
                                                <ArrowRight className="w-4 h-4" />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Header */}
      <header className="px-6 py-4 bg-white border-b border-slate-100">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <button onClick={() => router.back()} className="p-2 -ml-2 rounded-full hover:bg-slate-50 text-slate-500">
             <ArrowRight className="w-5 h-5 rotate-180" />
          </button>
          <div className="text-sm font-medium text-slate-500">
            Part 3: Discussion
          </div>
          <div className="w-9"></div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3 text-red-600">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <p className="text-sm">{error}</p>
            </div>
        )}

        {renderContent()}
      </main>
    </div>
  );
}

export default function SpeakingPart3Page() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    }>
      <SpeakingPart3Content />
    </Suspense>
  );
}

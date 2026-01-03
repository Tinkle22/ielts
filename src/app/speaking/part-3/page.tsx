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
  const currentQuestionIndexRef = useRef(0);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sessionTranscripts, setSessionTranscripts] = useState<{question: string, answer: string, submissionId?: string}[]>([]);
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

  // Removed duplicate hook calls and refs declarations
  const [silenceTimer, setSilenceTimer] = useState<NodeJS.Timeout | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const silenceStartRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      cancel();
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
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
    currentQuestionIndexRef.current = index;
    setAudioBlob(null);
    
    // Add a small delay for natural flow
    setTimeout(() => {
        speak(questions[index], () => {
            setStage('recording');
            startRecording(); // Auto-start recording
        });
    }, 800);
  };

  const finishTest = () => {
    setStage('completed');
    speak("Thank you. That is the end of the speaking test. Please check your results below.");
  };

  // Modified handleAnswerSubmit to be called automatically
  const handleAnswerSubmit = async (blobToSubmit?: Blob) => {
      const blob = blobToSubmit || audioBlob;
      if (!blob) return;
      
      setStage('processing');
      
      const formData = new FormData();
      const idx = currentQuestionIndexRef.current; // Use Ref for fresh index
      formData.append('audio', blob, 'part3.webm');
      formData.append('targetBand', profile?.target_band || '7.0');
      formData.append('topic', questions[idx]); 
      formData.append('part', '3');

      try {
          const response = await fetch('/api/speaking/evaluate', {
              method: 'POST',
              body: formData,
          });
          
          const data = await response.json();
          if (!response.ok) throw new Error(data.error);
          
          setSessionTranscripts(prev => [...prev, {
              question: questions[idx],
              answer: data.transcript,
              submissionId: data.submissionId
          }]);
          setEvaluations(prev => [...prev, data.evaluation]);
          setFeedbackData(data); 
          
          setAudioBlob(null);
          
          // Smooth transition to next question
          // We can add a small acknowledgment here if we want, but for speed we go to next
          // Example: speak("Okay.", () => askQuestion(...))
          askQuestion(idx + 1);
          
      } catch (err: any) {
          console.error(err);
          setError(err.message);
          setStage('recording'); // retry if failed
      }
  };


  // --- Recording with Silence Detection ---

  const startRecording = async () => {
    try {
      // Guard against server-side execution (redundant but safe)
      if (typeof window === 'undefined' || !navigator.mediaDevices) {
        setError("Audio recording not supported on this device");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      // Setup Silence Detection
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContextClass();
      audioContextRef.current = audioContext;
      const analyser = audioContext.createAnalyser();
      analyserRef.current = analyser;
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      
      analyser.fftSize = 256;
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      
      silenceStartRef.current = null;

      const checkSilence = () => {
        analyser.getByteFrequencyData(dataArray);
        
        // Calculate average volume
        let sum = 0;
        for(let i = 0; i < bufferLength; i++) {
            sum += dataArray[i];
        }
        const average = sum / bufferLength;

        // Threshold for silence (adjustable)
        // 10 is very quiet, 20 is background noise
        if (average < 15) {
            if (!silenceStartRef.current) {
                silenceStartRef.current = Date.now();
            } else if (Date.now() - silenceStartRef.current > 2500) { // 2.5 seconds of silence
                // Stop recording
                stopRecording(); 
                return; 
            }
        } else {
            silenceStartRef.current = null; // Reset if noise detected
        }
        
        animationFrameRef.current = requestAnimationFrame(checkSilence);
      };

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        stream.getTracks().forEach(track => track.stop());
        
        if (audioContext.state !== 'closed') {
            audioContext.close();
        }
        if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
        }
        
        // Auto-submit after stop
        handleAnswerSubmit(blob);
      };

      mediaRecorder.start();
      setIsRecording(true);
      setError(null);
      
      // Start silence detection loop
      checkSilence();
      
    } catch (err) {
      setError('Microphone access denied');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // --- Render Helpers ---

  const renderContent = () => {
    if (stage === 'completed') {
        // Calculate average scores if needed, or just show list
        const avgBand = evaluations.length > 0 
            ? (evaluations.reduce((acc, curr) => acc + (Number(curr?.overall_band) || 0), 0) / evaluations.length).toFixed(1)
            : "0.0";

        return (
            <div className="max-w-2xl mx-auto space-y-6">
                <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 text-center space-y-4">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto text-green-600 mb-4">
                        <MessageCircle className="w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900">Session Completed</h2>
                    <div className="text-3xl font-bold text-primary">Band {avgBand}</div>
                    <p className="text-slate-600">
                        You have completed Part 3. Here is a summary of your performance.
                    </p>
                    
                    <div className="text-left space-y-4 mt-8">
                        {evaluations.map((evalItem, idx) => (
                            <div key={idx} className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                <p className="font-medium text-slate-900 text-sm mb-2">{sessionTranscripts[idx]?.question}</p>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="text-xs font-bold px-2 py-1 bg-blue-100 text-blue-700 rounded">
                                        Band {evalItem?.overall_band || '?'}
                                    </span>
                                    {sessionTranscripts[idx]?.submissionId && (
                                      <a 
                                        href={`/feedback?id=${sessionTranscripts[idx]?.submissionId}&type=speaking`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
                                      >
                                        View Detailed Feedback <ArrowRight className="w-3 h-3" />
                                      </a>
                                    )}
                                </div>
                                <p className="text-sm text-slate-600 italic">"{sessionTranscripts[idx]?.answer}"</p>
                                
                                {evalItem?.improvements && evalItem.improvements.length > 0 && (
                                  <div className="mt-3 pt-3 border-t border-slate-200">
                                     <p className="text-xs font-bold text-slate-500 mb-1">Key Improvement:</p>
                                     <p className="text-xs text-slate-600">{evalItem.improvements[0]}</p>
                                  </div>
                                )}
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
                                    {[1,2,3,4,5,6,7,8].map(i => (
                                        <div key={i} className={`w-2 bg-primary rounded-full transition-all duration-100 ${
                                            isRecording ? 'animate-pulse' : 'h-2'
                                        }`} style={{ height: isRecording ? `${Math.random() * 40 + 10}px` : '8px' }}></div>
                                    ))}
                                </div>

                                <div className="flex flex-col items-center gap-4">
                                    <p className="text-sm text-slate-500 animate-pulse">
                                       {isRecording ? "Listening to your answer..." : "Preparing..."}
                                    </p>
                                    
                                    {isRecording && (
                                        <button
                                            onClick={stopRecording}
                                            className="px-6 py-2 rounded-full bg-slate-100 text-slate-600 text-sm font-medium hover:bg-slate-200 transition-colors"
                                        >
                                            I'm done speaking
                                        </button>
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

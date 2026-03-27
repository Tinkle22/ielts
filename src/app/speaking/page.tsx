/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useMemo, useState, useRef, useEffect, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Mic, Square, AlertCircle, Play, Timer, Send, Volume2, SkipForward } from 'lucide-react';
import { CtaButton } from '@/components/ui/CtaButton';
import { useTTS } from '@/hooks/useTTS';

const MAX_RECORDING_TIME = 180; // 3 minutes in seconds
const MIN_RECORDING_TIME = 5;
const PREP_TIME = 60; // 1 minute

type Stage = 'idle' | 'intro' | 'prep' | 'recording' | 'processing' | 'feedback_spoken' | 'completed';
type Part2Question = { id: string; topic: string; bullets: string[] };

function SpeakingContent() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const questionIndex = parseInt(searchParams.get('q') || '0');
  const [questions, setQuestions] = useState<Part2Question[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [questionsLoading, setQuestionsLoading] = useState(true);
  const list = useMemo(() => {
    const items = [...questions];
    items.push({
      id: 'custom',
      topic: 'Custom Topic',
      bullets: [
        'Describe your own topic',
        'Include key details',
        'Explain your reasoning',
        'Provide examples',
      ],
    });
    return items;
  }, [questions]);
  const safeIndex = Number.isNaN(questionIndex) ? 0 : questionIndex;
  const question = list[safeIndex] || list[0];
  const isCustom = safeIndex === list.length - 1;

  // State
  const [stage, setStage] = useState<Stage>('idle');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [prepTimeLeft, setPrepTimeLeft] = useState(PREP_TIME);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [customTopic, setCustomTopic] = useState("");
  const [feedbackData, setFeedbackData] = useState<any>(null);
  const [sessionEndedEarly, setSessionEndedEarly] = useState(false);

  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  // Hooks
  const { speak, cancel, isSpeaking, isSupported } = useTTS();

  useEffect(() => {
    let cancelled = false;
    const loadTopics = async () => {
      setQuestionsLoading(true);
      setLoadError(null);
      try {
        const res = await fetch('/api/questions?type=speaking&part=part-2');
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setQuestions([]);
          setLoadError(data.error || 'Failed to load topics');
        } else {
          const items = (data.items ?? []).map((item: { id: string; topic?: string | null; bullets?: string[] | null }) => ({
            id: item.id,
            topic: item.topic ?? 'Untitled',
            bullets: item.bullets ?? [],
          }));
          setQuestions(items);
        }
      } catch {
        if (cancelled) return;
        setQuestions([]);
        setLoadError('Failed to load topics');
      } finally {
        if (!cancelled) setQuestionsLoading(false);
      }
    };

    loadTopics();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioEl) {
        audioEl.pause();
        audioEl.src = '';
        audioEl.load();
      }
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      cancel();
    };
  }, [audioUrl, cancel]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // --- Interaction Logic ---

  const startInteractiveSession = () => {
    if (isCustom && !customTopic.trim()) {
      setError('Please enter a topic first.');
      return;
    }
    setError(null);
    setSessionEndedEarly(false);
    setStage('intro');
    
    const topicText = isCustom ? customTopic : question.topic;
    
    speak(
      `Hello. In this part of the test, I'm going to give you a topic and I'd like you to talk about it for one to two minutes. Before you talk, you'll have one minute to think about what you're going to say. Here is your topic: ${topicText}`,
      () => {
        // After intro, start prep
        startPrep();
      }
    );
  };

  const startPrep = () => {
    setStage('prep');
    setPrepTimeLeft(PREP_TIME);
    
    speak("You have one minute to prepare. Your time starts now.");

    // Start countdown
    timerRef.current = setInterval(() => {
      setPrepTimeLeft((prev) => {
        if (prev <= 1) {
          endPrep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const endPrep = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    
    speak(
      "Alright. Remember, you have one to two minutes for this, so don't worry if I stop you. Please start speaking now.",
      () => {
        setStage('recording');
        // We cannot auto-start recording due to browser policies usually, 
        // so we prompt the user to click the mic.
      }
    );
  };

  const skipPrep = () => {
    cancel(); // Stop speaking
    endPrep();
  };

  const endSession = () => {
    if (stage === 'idle' || stage === 'completed') return;

    cancel();

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }

    setIsRecording(false);
    setAudioBlob(null);
    setRecordingTime(0);
    setPrepTimeLeft(PREP_TIME);
    setFeedbackData(null);
    setSessionEndedEarly(true);
    setStage('completed');
  };

  // --- Recording Logic ---

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setError(null);
      setAudioBlob(null);

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => {
          if (prev >= MAX_RECORDING_TIME) {
            stopRecording();
            return prev;
          }
          return prev + 1;
        });
      }, 1000);

    } catch (err) {
      console.error('Error accessing microphone:', err);
      setError('Could not access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      
      // AI acknowledges completion
      speak("Thank you.");
    }
  };

  const resetRecording = () => {
    setAudioBlob(null);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current.load();
    }
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setRecordingTime(0);
    setError(null);
    setStage('recording'); // Go back to recording stage state
  };

  const handleSubmit = async () => {
    if (!audioBlob) return;

    setStage('processing');
    setError(null);
    
    // AI announces processing
    speak("Just a moment while I evaluate your score.");

    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.webm');
    formData.append('targetBand', profile?.target_band || '7.0');
    
    let topicToSend = "";
    if (isCustom) {
      topicToSend = customTopic;
    } else {
      topicToSend = `${question.topic}\n\nBullets:\n${question.bullets.join('\n')}`;
    }
    formData.append('topic', topicToSend);

    try {
      const response = await fetch('/api/speaking/evaluate', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to evaluate speaking');
      }

      setFeedbackData(data);
      setSessionEndedEarly(false);
      setStage('feedback_spoken');
      
      // Speak the feedback
      const evalData = data.evaluation;
      const feedbackText = `I have analyzed your speaking. You achieved an overall Band ${evalData.overall_band}. 
      ${evalData.strengths?.[0] ? `One of your strengths is: ${evalData.strengths[0]}.` : ''}
      ${evalData.improvements?.[0] ? `However, ${evalData.improvements[0]}.` : ''}
      Please review the full report for details.`;
      
      speak(feedbackText, () => {
         setStage('completed');
      });

    } catch (err: any) {
      console.error('Submission error:', err);
      setError(err.message);
      setStage('recording'); // Fallback to recording stage on error
    }
  };

  // --- Components ---

  const ExaminerAvatar = ({ speaking }: { speaking: boolean }) => (
    <div className="flex flex-col items-center justify-center mb-6">
      <div className={`relative w-24 h-24 rounded-full bg-slate-100 flex items-center justify-center border-4 ${speaking ? 'border-primary animate-pulse' : 'border-slate-200'}`}>
        {speaking && (
          <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
        )}
        <Volume2 className={`w-10 h-10 ${speaking ? 'text-primary' : 'text-slate-400'}`} />
      </div>
      <p className="text-sm font-medium text-slate-500 mt-3">
        {speaking ? "Examiner is speaking..." : "Examiner"}
      </p>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 p-4 pb-20">
      <div className="max-w-md mx-auto space-y-6">
        <header className="pt-4 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Speaking Practice</h1>
          <p className="text-gray-600">Part 2: Long Turn</p>
        </header>

        {questionsLoading ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <span className="text-sm font-medium">Loading topics...</span>
          </div>
        ) : (
          <>
            {/* --- STAGE: IDLE (Start Screen) --- */}
            {stage === 'idle' && (
              <div className="space-y-6">
                 <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-center">
                    <ExaminerAvatar speaking={false} />
                    <h2 className="text-lg font-bold text-slate-900 mb-2">Interactive Mode</h2>
                    <p className="text-slate-600 text-sm mb-6">
                      The AI examiner will guide you through the test, time your preparation, and provide spoken feedback.
                    </p>

                    {isCustom && (
                      <div className="mb-6 text-left">
                        <label className="text-sm font-bold text-slate-700 block mb-2">Enter Your Topic:</label>
                        <textarea
                          value={customTopic}
                          onChange={(e) => setCustomTopic(e.target.value)}
                          placeholder="Describe a..."
                          className="w-full h-32 p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                        />
                      </div>
                    )}
                    
                    <CtaButton onClick={startInteractiveSession} className="w-full">
                       <Play className="w-5 h-5 mr-2" />
                       Start Interview
                    </CtaButton>
                 </div>
                 
                 {!isCustom && (
                   <div className="text-center">
                     <p className="text-xs text-slate-400">Topic Preview: {question.topic}</p>
                   </div>
                 )}
              </div>
            )}

            {/* --- STAGE: INTRO / PREP / RECORDING / PROCESSING --- */}
            {stage !== 'idle' && stage !== 'completed' && (
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm transition-all">
            
            {/* Header Status */}
            <div className="flex justify-between items-center gap-2 mb-6">
               <span className="px-3 py-1 rounded-full bg-slate-100 text-xs font-bold text-slate-600 uppercase">
                 {stage === 'intro' ? 'Instructions' : 
                  stage === 'prep' ? 'Preparation' : 
                  stage === 'recording' ? 'Recording' : 
                  stage === 'feedback_spoken' ? 'Feedback' : 'Processing'}
               </span>
               <div className="flex items-center gap-2">
                 {stage === 'prep' && (
                   <div className="flex items-center gap-2 text-orange-600 font-mono font-bold">
                     <Timer className="w-4 h-4" />
                     {prepTimeLeft}s
                   </div>
                 )}
                 {stage !== 'processing' && stage !== 'feedback_spoken' && (
                   <button
                     onClick={endSession}
                     className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                   >
                     End Session
                   </button>
                 )}
               </div>
            </div>

            {/* Examiner Visual */}
            {(stage === 'intro' || stage === 'prep' || stage === 'feedback_spoken' || stage === 'processing') && (
              <ExaminerAvatar speaking={isSpeaking} />
            )}

            {/* Topic Display (Always visible during prep/recording) */}
            {(stage === 'prep' || stage === 'recording') && (
              <div className="bg-slate-50 p-4 rounded-xl text-slate-700 leading-relaxed mb-6 border border-slate-100">
                <p className="font-medium mb-2">{isCustom ? customTopic : question.topic}</p>
                {!isCustom && (
                  <ul className="list-disc list-inside space-y-1 text-sm text-slate-600">
                    {question.bullets.map((bullet, idx) => (
                      <li key={idx}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Stage: Prep Controls */}
            {stage === 'prep' && (
               <div className="text-center">
                 <p className="text-sm text-slate-500 mb-4">Take notes. The examiner will start the recording automatically when time is up.</p>
                 <button 
                   onClick={skipPrep}
                   className="text-primary text-sm font-semibold hover:underline flex items-center justify-center gap-1 mx-auto"
                 >
                   <SkipForward className="w-4 h-4" />
                   Skip Preparation
                 </button>
               </div>
            )}

            {/* Stage: Recording Controls */}
            {stage === 'recording' && (
              <div className="flex flex-col items-center justify-center space-y-8">
                <div className={`text-4xl font-mono font-bold tabular-nums ${isRecording ? 'text-red-500 animate-pulse' : 'text-slate-700'}`}>
                  {formatTime(recordingTime)}
                </div>

                {!audioBlob ? (
                  <button
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`w-24 h-24 rounded-full flex items-center justify-center transition-all transform hover:scale-105 active:scale-95 shadow-xl ${
                      isRecording 
                        ? 'bg-red-500 hover:bg-red-600 text-white ring-4 ring-red-100' 
                        : 'bg-primary hover:bg-primary/90 text-white ring-4 ring-primary/20'
                    }`}
                  >
                    {isRecording ? (
                      <Square className="w-10 h-10 fill-current" />
                    ) : (
                      <Mic className="w-10 h-10" />
                    )}
                  </button>
                ) : (
                  <div className="flex flex-col items-center gap-4 w-full">
                    <div className="flex gap-4">
                      <button
                        onClick={resetRecording}
                        className="px-6 py-3 rounded-xl bg-slate-100 text-slate-600 font-medium hover:bg-slate-200 transition-colors"
                      >
                        Re-record
                      </button>
                      {audioUrl && (
                        <audio ref={audioRef} src={audioUrl} controls className="hidden" />
                      )}
                    </div>
                    
                    <CtaButton 
                      onClick={handleSubmit} 
                      className="w-full"
                    >
                      <Send className="w-5 h-5 mr-2" />
                      Submit to Examiner
                    </CtaButton>
                  </div>
                )}
                
                {!audioBlob && (
                   <p className="text-sm text-slate-500">
                     {isRecording ? "Recording... Click stop when finished." : "Click the microphone to start speaking."}
                   </p>
                )}
              </div>
            )}

            {/* Stage: Processing */}
            {stage === 'processing' && (
              <div className="flex flex-col items-center py-8">
                <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
                <p className="text-slate-600 font-medium">Analyzing your speech...</p>
              </div>
            )}

            {/* Stage: Feedback Spoken */}
            {stage === 'feedback_spoken' && (
              <div className="text-center space-y-4">
                 <p className="text-lg font-medium text-slate-900">
                   "Overall Band {feedbackData?.evaluation?.overall_band}"
                 </p>
                 <div className="h-1 w-20 bg-primary/20 mx-auto rounded-full overflow-hidden">
                   <div className="h-full bg-primary animate-progress-indeterminate" />
                 </div>
                 <p className="text-sm text-slate-500">Listen to the examiner's summary...</p>
              </div>
            )}

            {error && (
              <div className="mt-4 flex items-center gap-2 text-red-500 text-sm bg-red-50 px-4 py-2 rounded-lg">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}
          </div>
        )}

        {/* --- STAGE: COMPLETED --- */}
            {stage === 'completed' && feedbackData && (
               <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm text-center space-y-6">
              <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-2">
                 <span className="text-2xl font-bold">{feedbackData.evaluation.overall_band}</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">Evaluation Complete</h2>
              <p className="text-slate-600">
                The examiner has finished the assessment. View your detailed report for grammar, vocabulary, and pronunciation breakdown.
              </p>
              <CtaButton onClick={() => router.push(`/feedback?id=${feedbackData.submissionId}&type=speaking`)} className="w-full">
                View Full Report
              </CtaButton>
           </div>
            )}

            {stage === 'completed' && !feedbackData && sessionEndedEarly && (
              <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm text-center space-y-4">
                <h2 className="text-xl font-bold text-slate-900">Session Ended</h2>
                <p className="text-slate-600">Your speaking session was ended before submission.</p>
                <CtaButton onClick={() => router.push('/dashboard/speaking')} className="w-full">
                  Back to Speaking Dashboard
                </CtaButton>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function SpeakingPage() {
  return (
    <Suspense fallback={<div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>}>
      <SpeakingContent />
    </Suspense>
  );
}






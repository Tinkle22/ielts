/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useMemo, useState, useRef, useEffect, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Mic, Square, AlertCircle, Play, Send, Volume2, ArrowRight, MessageCircle } from 'lucide-react';
import { CtaButton } from '@/components/ui/CtaButton';
import { useTTS } from '@/hooks/useTTS';

type Stage = 'idle' | 'intro' | 'asking' | 'recording' | 'processing' | 'feedback_spoken' | 'completed';
type Part3Topic = { id: string; title: string; questions: string[] };

type ConversationTurn = { question: string; answer: string };

function SpeakingPart3Content() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const topicIndex = parseInt(searchParams.get('q') || '0');
  const [topics, setTopics] = useState<Part3Topic[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [topicsLoading, setTopicsLoading] = useState(true);
  const list = useMemo(() => {
    const items = [...topics];
    items.push({
      id: 'custom',
      title: 'Custom Discussion',
      questions: [
        'Practice discussing your own topic',
        'Explain your ideas clearly',
      ],
    });
    return items;
  }, [topics]);
  const safeIndex = Number.isNaN(topicIndex) ? 0 : topicIndex;
  const topic = list[safeIndex] || list[0];
  const isCustom = safeIndex === list.length - 1;

  // We need to keep track of adapted questions
  const [sessionQuestions, setSessionQuestions] = useState<string[]>([]);
  const sessionQuestionsRef = useRef<string[]>([]);
  const conversationHistoryRef = useRef<ConversationTurn[]>([]);

  useEffect(() => {
    const nextQuestions = topic?.questions?.length ? [...topic.questions] : [];
    sessionQuestionsRef.current = nextQuestions;
    setSessionQuestions(nextQuestions);
    conversationHistoryRef.current = [];
    recordedAnswersRef.current = [];
    setRecordedAnswers([]);
    setCurrentQuestionIndex(0);
    currentQuestionIndexRef.current = 0;
    finalizingSessionRef.current = false;
    endingSessionRef.current = false;
    setEndingSession(false);
    setFinalEvaluation(null);
  }, [topic]);

  // State
  const [stage, setStage] = useState<Stage>('idle');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const currentQuestionIndexRef = useRef(0);
  const endingSessionRef = useRef(false);
  const finalizingSessionRef = useRef(false);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [endingSession, setEndingSession] = useState(false);
  const [recordedAnswers, setRecordedAnswers] = useState<{question: string, blob: Blob}[]>([]);
  const recordedAnswersRef = useRef<{question: string, blob: Blob, transcriptPromise?: Promise<string>}[]>([]);
  const [finalEvaluation, setFinalEvaluation] = useState<any>(null);
  const [visualizerHeights, setVisualizerHeights] = useState<number[]>(() => Array(8).fill(8));

  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  // Hooks
  const { speak, cancel, isSpeaking } = useTTS();

  useEffect(() => {
    let cancelled = false;
    const loadTopics = async () => {
      setTopicsLoading(true);
      setLoadError(null);
      try {
        const res = await fetch('/api/questions?type=speaking&part=part-3');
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
        if (!cancelled) setTopicsLoading(false);
      }
    };

    loadTopics();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      cancel();
    };
  }, [cancel]);

  useEffect(() => {
    if (!isRecording) {
      setVisualizerHeights(Array(8).fill(8));
      return;
    }

    const interval = setInterval(() => {
      setVisualizerHeights(Array(8).fill(0).map(() => Math.random() * 40 + 10));
    }, 120);

    return () => clearInterval(interval);
  }, [isRecording]);

  // Removed duplicate hook calls and refs declarations
  const [silenceTimer, setSilenceTimer] = useState<NodeJS.Timeout | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const silenceStartRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      cancel();
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => null);
      }
      audioContextRef.current = null;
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
    const questionsForSession = sessionQuestionsRef.current;

    if (index >= questionsForSession.length) {
      finishTest();
      return;
    }

    const questionToAsk = questionsForSession[index];
    if (!questionToAsk) {
      finishTest();
      return;
    }

    setStage('asking');
    setCurrentQuestionIndex(index);
    currentQuestionIndexRef.current = index;
    setAudioBlob(null);

    // Add a very small delay for natural flow
    setTimeout(() => {
      speak(questionToAsk, () => {
        setStage('recording');
        startRecording();
      });
    }, 200);
  };

  const finishTest = async () => {
    if (finalizingSessionRef.current) return;
    finalizingSessionRef.current = true;

    setStage('processing');
    setIsRecording(false);
    setAudioBlob(null);
    speak("Thank you. That is the end of the speaking test. Please wait while I evaluate your performance.");
    
    // Submit all answers
    await submitFullSession();
  };

  const endSession = async () => {
    if (stage === 'idle' || stage === 'completed' || stage === 'processing' || stage === 'feedback_spoken') {
      return;
    }

    cancel();
    endingSessionRef.current = true;
    setEndingSession(true);

    if (isRecording && mediaRecorderRef.current?.state === 'recording') {
      stopRecording();
      return;
    }

    await finishTest();
  };

  const handleAnswerSubmit = async (blobToSubmit?: Blob) => {
      const blob = blobToSubmit || audioBlob;
      // Note: We proceed even if blob is null/empty to record a "skipped" answer

      const idx = currentQuestionIndexRef.current;
      const questionsForSession = sessionQuestionsRef.current;
      const question = questionsForSession[idx] || sessionQuestions[idx] || 'Question unavailable';

      let answerTranscript = "(No answer provided)";

      if (blob && blob.size > 0) {
          try {
              // Hide latency with an acknowledgment first
              const acknowledgments = ["Okay.", "Right.", "I see.", "Thank you."];
              const randomAck = acknowledgments[Math.floor(Math.random() * acknowledgments.length)];
              setStage('asking');
              speak(randomAck, () => {});

              const formData = new FormData();
              const fileToSend = new File([blob], 'recording.webm', { type: blob.type || 'audio/webm' });
              formData.append('audio', fileToSend);
              formData.append('mode', 'transcribe');

              const res = await fetch('/api/speaking/evaluate', {
                  method: 'POST',
                  body: formData
              });
              const data = await res.json();
              if (res.ok && data.transcript) {
                  answerTranscript = data.transcript;
              }
          } catch (e) {
              console.error("Transcription failed", e);
              answerTranscript = "(Audio transcription failed)";
          }
      }

      const newAnswer = {
          question,
          blob: blob || new Blob([]),
          transcriptPromise: Promise.resolve(answerTranscript)
      };

      // Store the answer in state and ref
      setRecordedAnswers(prev => [...prev, newAnswer]);
      recordedAnswersRef.current.push(newAnswer);

      setAudioBlob(null);

      const nextHistory = [...conversationHistoryRef.current, { question, answer: answerTranscript }];
      conversationHistoryRef.current = nextHistory;

      if (endingSessionRef.current) {
          await finishTest();
          return;
      }

      // Check if we have more questions
      if (idx + 1 < questionsForSession.length) {
          let nextQuestion = questionsForSession[idx + 1] || '';

          const canAdapt =
            Boolean(nextQuestion) &&
            answerTranscript !== "(No answer provided)" &&
            answerTranscript !== "(Audio transcription failed)" &&
            answerTranscript.trim().length > 0;

          // Try to adapt the question using current answer + recent context
          if (canAdapt) {
              try {
                  const adaptRes = await fetch('/api/speaking/adapt', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                          currentQuestion: question,
                          currentAnswer: answerTranscript,
                          nextQuestion,
                          part: 3,
                          topic: topic.title,
                          history: nextHistory,
                      })
                  });
                  if (adaptRes.ok) {
                      const adaptData = await adaptRes.json();
                      if (typeof adaptData.adaptedQuestion === 'string' && adaptData.adaptedQuestion.trim()) {
                          nextQuestion = adaptData.adaptedQuestion.trim();
                      }
                  }
              } catch (e) {
                  console.error("Failed to adapt question", e);
              }
          }

          if (nextQuestion && nextQuestion !== questionsForSession[idx + 1]) {
              const updatedQuestions = [...sessionQuestionsRef.current];
              updatedQuestions[idx + 1] = nextQuestion;
              sessionQuestionsRef.current = updatedQuestions;
              setSessionQuestions(updatedQuestions);
          }

          // We already spoke the acknowledgment earlier to hide the network latency, so just ask next question.
          // Fallback just in case we didn't speak it.
          const proceedToNext = () => askQuestion(idx + 1);

          if (!isSpeaking) {
              proceedToNext();
          } else {
               // The acknowledgment is still playing. Wait a bit then proceed.
               setTimeout(proceedToNext, 600);
          }
      } else {
          finishTest();
      }
  };

  const submitFullSession = async () => {
      const answers = recordedAnswersRef.current;
      if (answers.length === 0) {
          setFinalEvaluation(null);
          setStage('completed');
          setEndingSession(false);
          endingSessionRef.current = false;
          return;
      }
      
      // Wait for all transcriptions to complete
      let sessionData;
      try {
          sessionData = await Promise.all(
            answers.map(async (a) => ({
                question: a.question,
                answer: await (a.transcriptPromise || Promise.resolve(""))
            }))
          );
      } catch (e) {
          console.error("Error resolving transcripts", e);
          setError("Some answers could not be processed.");
          setStage('completed');
          setEndingSession(false);
          endingSessionRef.current = false;
          return;
      }
      
      const formData = new FormData();
      formData.append('mode', 'finalize_session');
      formData.append('sessionData', JSON.stringify(sessionData));
      formData.append('targetBand', profile?.target_band || '7.0');
      formData.append('topic', topic.title);
      formData.append('part', '3');

      try {
          const response = await fetch('/api/speaking/evaluate', {
              method: 'POST',
              body: formData,
          });
          
          const data = await response.json();
          if (!response.ok) throw new Error(data.error);
          
          setFinalEvaluation(data);
          setStage('feedback_spoken');
          setEndingSession(false);
          endingSessionRef.current = false;
          // Speak feedback summary
          const evalData = data.evaluation;
          const feedbackText = `I have analyzed your speaking. You achieved an overall Band ${evalData.overall_band}. 
          ${evalData.strengths?.[0] ? `One of your strengths is: ${evalData.strengths[0]}.` : ''}
          ${evalData.improvements?.[0] ? `However, ${evalData.improvements[0]}.` : ''}
          Please review the full report for details.`;
          
          speak(feedbackText, () => {
             setStage('completed');
          });
          
      } catch (err: any) {
          console.error(err);
          setError(err.message);
          setStage('completed');
          setEndingSession(false);
          endingSessionRef.current = false;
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
      
      analyser.fftSize = 2048; // Increased window for better time-domain resolution
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      
      silenceStartRef.current = null;

      const checkSilence = () => {
        analyser.getByteTimeDomainData(dataArray); // Use TimeDomain for better volume detection
        
        // Calculate RMS (Root Mean Square) volume
        let sum = 0;
        for(let i = 0; i < bufferLength; i++) {
            const x = dataArray[i] - 128; // Center at 0 (128 is silence in 8-bit)
            sum += x * x;
        }
        const rms = Math.sqrt(sum / bufferLength);

        // Threshold for silence (RMS value)
        // 5 is a safe threshold for "quiet but present" vs "background noise"
        if (rms < 5) {
            if (!silenceStartRef.current) {
                silenceStartRef.current = Date.now();
            } else if (Date.now() - silenceStartRef.current > 3500) { // Increased to 3.5 seconds
                // Stop recording
                stopRecording(); 
                return; 
            }
        } else {
            silenceStartRef.current = null; // Reset if noise/speech detected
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
            audioContext.close().catch(() => null);
        }
        if (audioContextRef.current === audioContext) {
            audioContextRef.current = null;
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
        if (!finalEvaluation) {
             // Fallback if no evaluation (e.g. error occurred)
             return (
                <div className="max-w-2xl mx-auto space-y-6">
                    <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 text-center space-y-4">
                         <h2 className="text-xl font-bold text-slate-900">Session Ended</h2>
                         <p className="text-slate-600">Please check your dashboard for results.</p>
                         <div className="pt-6 flex gap-3 justify-center">
                            <CtaButton onClick={() => router.push('/dashboard/speaking')}>
                                Back to Dashboard
                            </CtaButton>
                        </div>
                    </div>
                </div>
             );
        }

        const evalData = finalEvaluation.evaluation;

        return (
            <div className="max-w-2xl mx-auto space-y-6">
                <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 text-center space-y-4">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto text-green-600 mb-4">
                        <MessageCircle className="w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900">Session Completed</h2>
                    <div className="text-3xl font-bold text-primary">Band {evalData.overall_band}</div>
                    <p className="text-slate-600">
                        You have completed Part 3. Here is a summary of your performance.
                    </p>
                    
                    {/* Strengths & Weaknesses Summary */}
                    <div className="text-left space-y-4 mt-8 bg-slate-50 p-6 rounded-xl border border-slate-100">
                        {evalData.strengths && evalData.strengths.length > 0 && (
                            <div>
                                <h4 className="font-bold text-slate-700 text-sm mb-2">Strengths</h4>
                                <ul className="list-disc list-inside text-sm text-slate-600 space-y-1">
                                    {evalData.strengths.slice(0, 3).map((s: string, i: number) => (
                                        <li key={i}>{s}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                         {evalData.improvements && evalData.improvements.length > 0 && (
                            <div className="mt-4">
                                <h4 className="font-bold text-slate-700 text-sm mb-2">Areas for Improvement</h4>
                                <ul className="list-disc list-inside text-sm text-slate-600 space-y-1">
                                    {evalData.improvements.slice(0, 3).map((s: string, i: number) => (
                                        <li key={i}>{s}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>

                    <div className="pt-6 flex gap-3 justify-center">
                        <CtaButton onClick={() => router.push('/dashboard/speaking')}>
                            Back to Dashboard
                        </CtaButton>
                        <CtaButton onClick={() => router.push(`/feedback?id=${finalEvaluation.submissionId}&type=speaking`)} variant="outline">
                             View Full Report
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
                        {isSpeaking ? 'Speaking...' : stage === 'recording' ? 'Listening...' : stage === 'processing' ? 'Evaluating...' : stage === 'feedback_spoken' ? 'Giving Feedback...' : 'Waiting...'}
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

            {(stage === 'recording' || stage === 'processing' || stage === 'feedback_spoken') && (
                <div className="space-y-6">
                    <div className="bg-white p-8 rounded-2xl shadow-lg border border-slate-100 text-center space-y-6">
                        <h3 className="text-lg font-medium text-slate-900">
                            {stage === 'processing' ? 'Processing your answer...' : 
                             stage === 'feedback_spoken' ? 'Feedback' : 'Your turn to speak'}
                        </h3>
                        
                        {stage === 'processing' ? (
                            <div className="flex justify-center py-8">
                                <Loader2 className="w-12 h-12 text-primary animate-spin" />
                            </div>
                        ) : stage === 'feedback_spoken' ? (
                             <div className="flex flex-col items-center py-4">
                                <div className="text-3xl font-bold text-primary mb-2">Band {finalEvaluation?.evaluation?.overall_band}</div>
                                <p className="text-slate-500">Listen to the examiner's summary...</p>
                             </div>
                        ) : (
                            <>
                                {/* Visualizer placeholder */}
                                <div className="h-16 flex items-center justify-center gap-1">
                                    {visualizerHeights.map((height, i) => (
                                        <div
                                            key={i}
                                            className={`w-2 bg-primary rounded-full transition-all duration-100 ${
                                                isRecording ? 'animate-pulse' : 'h-2'
                                            }`}
                                            style={{ height: isRecording ? `${height}px` : '8px' }}
                                        ></div>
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
          <div className="min-w-[4rem] flex justify-end">
            {stage !== 'idle' && stage !== 'completed' && (
              <button
                onClick={() => void endSession()}
                disabled={endingSession || stage === 'processing'}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                End Session
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3 text-red-600">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <p className="text-sm">{error}</p>
            </div>
        )}

        {topicsLoading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <span className="mt-3 text-sm font-medium">Loading questions...</span>
          </div>
        ) : (
          renderContent()
        )}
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








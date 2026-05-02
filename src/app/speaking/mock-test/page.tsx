/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useMemo, useState, useRef, useEffect, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { 
  Loader2, Mic, Square, AlertCircle, Play, Send, 
  Volume2, ArrowRight, Timer, SkipForward, CheckCircle2,
  Trophy, BookOpen, Clock, Target
} from 'lucide-react';
import { CtaButton } from '@/components/ui/CtaButton';
import { useTTS } from '@/hooks/useTTS';

// Types
type TestPart = 1 | 2 | 3;
type Stage = 
  | 'welcome' 
  | 'loading'
  | 'part1_intro' | 'part1_asking' | 'part1_recording' 
  | 'part2_intro' | 'part2_prep' | 'part2_recording'
  | 'part3_intro' | 'part3_asking' | 'part3_recording'
  | 'processing' | 'completed';

type SpeakingQuestion = {
  id: string;
  part: string;
  title: string;
  topic: string;
  questions: string[];
  bullets: string[];
};

type ConversationTurn = {
  question: string;
  answer: string;
};

// Constants
const MAX_PART2_RECORDING_TIME = 120; // 2 minutes
const PART2_PREP_TIME = 60; // 1 minute

function SpeakingMockTestContent() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const { speak, cancel, isSpeaking } = useTTS();

  // --- State ---
  const [stage, setStage] = useState<Stage>('welcome');
  const [error, setError] = useState<string | null>(null);
  
  // Questions Data
  const [allQuestions, setAllQuestions] = useState<SpeakingQuestion[]>([]);
  const [testQuestions, setTestQuestions] = useState<{
    part1?: SpeakingQuestion;
    part2?: SpeakingQuestion;
    part3?: SpeakingQuestion;
  }>({});

  // Part 1 State
  const [p1Index, setP1Index] = useState(0);
  
  // Part 2 State
  const [prepTimeLeft, setPrepTimeLeft] = useState(PART2_PREP_TIME);
  const [p2RecordingTime, setP2RecordingTime] = useState(0);
  
  // Part 3 State
  const [p3Index, setP3Index] = useState(0);

  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [fullTranscriptData, setFullTranscriptData] = useState<ConversationTurn[]>([]);
  
  // Final Results
  const [finalEvaluation, setFinalEvaluation] = useState<any>(null);

  // --- Refs ---
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const silenceStartRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const currentPartRef = useRef<TestPart>(1);
  const transcriptRef = useRef<ConversationTurn[]>([]);

  // --- Initialization ---
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const res = await fetch('/api/questions?type=speaking');
        const data = await res.json();
        if (res.ok) {
          const items = data.items || [];
          setAllQuestions(items);
        } else {
          setError("Failed to load test questions.");
        }
      } catch (err) {
        setError("Network error loading questions.");
      }
    };
    fetchQuestions();
  }, []);

  useEffect(() => {
    return () => {
      cancel();
      stopAllTimers();
    };
  }, [cancel]);

  const stopAllTimers = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    if (audioContextRef.current) audioContextRef.current.close().catch(() => null);
  };

  const startTest = () => {
    if (allQuestions.length === 0) return;

    // Pick random questions for each part
    const p1s = allQuestions.filter(q => q.part === 'part-1');
    const p2s = allQuestions.filter(q => q.part === 'part-2');
    const p3s = allQuestions.filter(q => q.part === 'part-3');

    const p1 = p1s[Math.floor(Math.random() * p1s.length)];
    const p2 = p2s[Math.floor(Math.random() * p2s.length)];
    let p3 = p3s.find(q => q.title === p2.title);
    if (!p3) p3 = p3s[Math.floor(Math.random() * p3s.length)];

    // Simulate real IELTS Part 1 intro questions in a logical order
    const starterTitles = ["Work and Studies", "Hometown", "Home", "Studies", "Work"];
    const starter = p1s.find(q => starterTitles.some(t => q.title?.includes(t))) || p1s[0];
    const secondary = p1s.find(q => q.id !== starter.id) || p1s[Math.floor(Math.random() * p1s.length)];

    const part1Questions = [
      "Good morning. My name is Max. Can you tell me your full name, please?",
      "And what can I call you?",
      "Thank you. And where are you from?",
      "Can I see your identification, please?",
      `Thank you. Now, in this first part, I'd like to ask you some questions about yourself. Let's talk about ${starter.title || 'your daily life'}. ${starter.questions[0] || 'What do you do?'}`,
      ...(starter.questions.slice(1, 3) || []),
      `Now let's move on to talk about ${secondary.title || 'another topic'}. ${secondary.questions[0] || 'How do you spend your weekends?'}`,
      ...(secondary.questions.slice(1, 3) || [])
    ];

    const part1WithIntro = {
      ...p1,
      questions: part1Questions
    };

    setTestQuestions({ part1: part1WithIntro, part2: p2, part3: p3 });
    setStage('part1_intro');
    
    speak("Good day. This is the speaking component of the International English Language Testing System. The examiner is Max. The candidate is " + (profile?.full_name || "a student") + ". We will now begin Part 1.", () => {
        setStage('part1_asking');
        askP1Question(0, part1WithIntro);
    });
  };

  // --- Part 1 Logic ---
  const askP1Question = (index: number, p1Data?: SpeakingQuestion) => {
    const data = p1Data || testQuestions.part1;
    if (!data || index >= data.questions.length || index >= 12) { // Increased limit for full Part 1
        startPart2();
        return;
    }

    setP1Index(index);
    setStage('part1_asking');
    const question = data.questions[index];
    
    setTimeout(() => {
      speak(question, () => {
        setStage('part1_recording');
        startRecording(1);
      });
    }, 400);
  };

  // --- Part 2 Logic ---
  const startPart2 = () => {
    currentPartRef.current = 2;
    setStage('part2_intro');
    speak("Now, let's move on to Part 2. I'm going to give you a topic and I'd like you to talk about it for one to two minutes. Before you talk, you'll have one minute to think about what you're going to say. You can make some notes if you wish.", () => {
      setStage('part2_prep');
      startP2Prep();
    });
  };

  const startP2Prep = () => {
    setPrepTimeLeft(PART2_PREP_TIME);
    speak("Here is your topic. You have one minute to prepare. Your time starts now.");
    
    timerRef.current = setInterval(() => {
      setPrepTimeLeft((prev) => {
        if (prev <= 1) {
          endP2Prep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const endP2Prep = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    speak("Alright. Remember, you have one to two minutes for this, so don't worry if I stop you. Please start speaking now.", () => {
        setStage('part2_recording');
        startRecording(2);
    });
  };

  const skipP2Prep = () => {
    cancel();
    endP2Prep();
  };

  // --- Part 3 Logic ---
  const startPart3 = () => {
    currentPartRef.current = 3;
    setStage('part3_intro');
    const p3Data = testQuestions.part3;
    speak(`We've been talking about ${testQuestions.part2?.title || 'a topic'}, and I'd like to discuss with you one or two more general questions related to this. Let's consider ${p3Data?.title || 'this'} further.`, () => {
        setStage('part3_asking');
        askP3Question(0, p3Data);
    });
  };

  const askP3Question = (index: number, p3Data?: SpeakingQuestion) => {
    const data = p3Data || testQuestions.part3;
    if (!data || index >= data.questions.length || index >= 3) { // Limit to 3 questions for Part 3 mock
        finishTest();
        return;
    }

    setP3Index(index);
    setStage('part3_asking');
    const question = data.questions[index];
    
    setTimeout(() => {
      speak(question, () => {
        setStage('part3_recording');
        startRecording(3);
      });
    }, 400);
  };

  // --- Recording Logic ---
  const startRecording = async (part: TestPart) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      // Silence detection for P1 and P3
      if (part === 1 || part === 3) {
          setupSilenceDetection(stream, part);
      } else if (part === 2) {
          // Timer for P2
          setP2RecordingTime(0);
          timerRef.current = setInterval(() => {
            setP2RecordingTime(prev => {
                if (prev >= MAX_PART2_RECORDING_TIME) {
                    stopRecording();
                    return prev;
                }
                return prev + 1;
            });
          }, 1000);
      }

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        stream.getTracks().forEach(track => track.stop());
        
        // Handle post-recording
        handleRecordingStop(blob, part);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      setError("Microphone access denied.");
    }
  };

  const setupSilenceDetection = (stream: MediaStream, part: TestPart) => {
    const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
    const audioContext = new AudioContextClass();
    audioContextRef.current = audioContext;
    const analyser = audioContext.createAnalyser();
    analyserRef.current = analyser;
    const source = audioContext.createMediaStreamSource(stream);
    source.connect(analyser);
    analyser.fftSize = 2048;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    silenceStartRef.current = null;

    const checkSilence = () => {
        analyser.getByteTimeDomainData(dataArray);
        let sum = 0;
        for(let i = 0; i < bufferLength; i++) {
            const x = dataArray[i] - 128;
            sum += x * x;
        }
        const rms = Math.sqrt(sum / bufferLength);

        if (rms < 5) {
            if (!silenceStartRef.current) silenceStartRef.current = Date.now();
            else if (Date.now() - silenceStartRef.current > (part === 1 ? 3000 : 4000)) {
                stopRecording();
                return;
            }
        } else {
            silenceStartRef.current = null;
        }
        animationFrameRef.current = requestAnimationFrame(checkSilence);
    };
    checkSilence();
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    }
  };

  const handleRecordingStop = async (blob: Blob, part: TestPart) => {
    // 1. Transcribe
    let transcript = "";
    try {
        const formData = new FormData();
        formData.append('audio', blob, 'recording.webm');
        formData.append('mode', 'transcribe');
        const res = await fetch('/api/speaking/evaluate', { method: 'POST', body: formData });
        const data = await res.json();
        transcript = data.transcript || "(No clear speech detected)";
    } catch (e) {
        transcript = "(Transcription failed)";
    }

    // 2. Add to full transcript
    let question = "";
    if (part === 1) question = testQuestions.part1?.questions[p1Index] || "";
    else if (part === 2) question = `Part 2 Topic: ${testQuestions.part2?.topic}`;
    else if (part === 3) question = testQuestions.part3?.questions[p3Index] || "";

    const turn = { question, answer: transcript };
    transcriptRef.current.push(turn);
    setFullTranscriptData([...transcriptRef.current]);

    // 3. Natural transition
    if (part === 1) {
        if (p1Index < 3) {
            // Rapid fire for identity check
            askP1Question(p1Index + 1);
        } else {
            const acknowledgments = ["Okay.", "I see.", "Thank you.", "Right."];
            const ack = acknowledgments[Math.floor(Math.random() * acknowledgments.length)];
            speak(ack, () => {
                askP1Question(p1Index + 1);
            });
        }
    } else if (part === 2) {
        speak("Thank you.", () => {
            startPart3();
        });
    } else if (part === 3) {
        const acknowledgments = ["Right.", "Thank you very much.", "I see your point."];
        const ack = acknowledgments[Math.floor(Math.random() * acknowledgments.length)];
        speak(ack, () => {
            askP3Question(p3Index + 1);
        });
    }
  };

  const finishTest = async () => {
    setStage('processing');
    speak("Thank you. That is the end of the speaking test. Please wait while I evaluate your overall performance across all three parts.");

    try {
        const fullTranscriptText = transcriptRef.current.map(t => 
            `Examiner: ${t.question}\nCandidate: ${t.answer}`
        ).join('\n\n');

        const formData = new FormData();
        formData.append('mode', 'finalize_session');
        formData.append('sessionData', JSON.stringify(transcriptRef.current));
        formData.append('targetBand', profile?.target_band || '7.0');
        formData.append('topic', `Full Mock Test: ${testQuestions.part2?.title}`);
        formData.append('part', 'all');

        const response = await fetch('/api/speaking/evaluate', {
            method: 'POST',
            body: formData,
        });
        
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        
        setFinalEvaluation(data);
        setStage('completed');
        
        const feedbackText = `I have completed your evaluation. You achieved an overall Band ${data.evaluation.overall_band}. Excellent effort. Please review the detailed breakdown.`;
        speak(feedbackText);
    } catch (err: any) {
        setError(err.message || "Failed to evaluate test.");
        setStage('completed');
    }
  };

  // --- Renders ---

  if (stage === 'welcome') {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100">
           <div className="bg-primary p-8 text-white text-center">
              <h1 className="text-3xl font-bold mb-2">IELTS Speaking Mock Test</h1>
              <p className="opacity-90">Experience a full 11-14 minute interview with an AI examiner.</p>
           </div>
           
           <div className="p-8 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                 <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                    <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
                       <span className="font-bold">1</span>
                    </div>
                    <h3 className="font-bold text-slate-800 mb-1">Part 1</h3>
                    <p className="text-xs text-slate-500">Introduction & Interview (4-5 mins)</p>
                 </div>
                 <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                    <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
                       <span className="font-bold">2</span>
                    </div>
                    <h3 className="font-bold text-slate-800 mb-1">Part 2</h3>
                    <p className="text-xs text-slate-500">Long Turn (3-4 mins)</p>
                 </div>
                 <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                    <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
                       <span className="font-bold">3</span>
                    </div>
                    <h3 className="font-bold text-slate-800 mb-1">Part 3</h3>
                    <p className="text-xs text-slate-500">Discussion (4-5 mins)</p>
                 </div>
              </div>

              <div className="bg-amber-50 p-6 rounded-2xl border border-amber-100">
                 <h4 className="flex items-center gap-2 font-bold text-amber-800 mb-2">
                    <AlertCircle className="w-5 h-5" />
                    Before you start
                 </h4>
                 <ul className="text-sm text-amber-700 space-y-2 list-disc list-inside">
                    <li>Ensure you are in a quiet environment.</li>
                    <li>Use headphones with a microphone for best results.</li>
                    <li>The examiner will use silence detection to move to the next question.</li>
                    <li>A full test takes about 15 minutes.</li>
                 </ul>
              </div>

              <CtaButton onClick={startTest} className="w-full py-6 text-lg" showArrow>
                 Start Full Mock Test
              </CtaButton>
           </div>
        </div>
      </div>
    );
  }

  if (stage === 'completed') {
    const evalData = finalEvaluation?.evaluation;
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100 text-center">
            <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trophy className="w-10 h-10" />
            </div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Mock Test Completed!</h1>
            <p className="text-slate-500 mb-8">You've successfully completed all three parts of the IELTS Speaking test.</p>
            
            {evalData ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                    <div className="space-y-4">
                        <div className="text-6xl font-black text-primary mb-2">Band {evalData.overall_band}</div>
                        <p className="text-sm font-medium text-slate-600 uppercase tracking-wider">Estimated Band Score</p>
                        
                        <div className="grid grid-cols-2 gap-4 pt-4">
                            {[
                                { label: 'Fluency', val: evalData.fluency },
                                { label: 'Vocab', val: evalData.vocabulary },
                                { label: 'Grammar', val: evalData.grammar },
                                { label: 'Pronun', val: evalData.pronunciation }
                            ].map(stat => (
                                <div key={stat.label} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                                    <div className="text-xl font-bold text-slate-800">{stat.val}</div>
                                    <div className="text-[10px] text-slate-500 uppercase">{stat.label}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                    
                    <div className="text-left space-y-6">
                        <div>
                            <h4 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
                                <CheckCircle2 className="w-5 h-5 text-green-500" /> Key Strengths
                            </h4>
                            <ul className="space-y-2">
                                {evalData.strengths?.slice(0, 3).map((s: string, i: number) => (
                                    <li key={i} className="text-sm text-slate-600 flex items-start gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                                        {s}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
                                <Target className="w-5 h-5 text-amber-500" /> Focus Areas
                            </h4>
                            <ul className="space-y-2">
                                {evalData.improvements?.slice(0, 3).map((s: string, i: number) => (
                                    <li key={i} className="text-sm text-slate-600 flex items-start gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                                        {s}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="p-8 bg-red-50 text-red-600 rounded-2xl mb-8">
                    {error || "Evaluation data unavailable. Please check your results in the dashboard."}
                </div>
            )}

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <CtaButton onClick={() => router.push(`/feedback?id=${finalEvaluation?.submissionId}&type=speaking`)} className="px-8">
                    View Detailed Feedback
                </CtaButton>
                <CtaButton onClick={() => router.push('/dashboard')} variant="outline" className="px-8">
                    Back to Dashboard
                </CtaButton>
            </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-50">
         <div className="max-w-4xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
               <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center font-bold">
                  {stage.startsWith('part1') ? '1' : stage.startsWith('part2') ? '2' : stage.startsWith('part3') ? '3' : '...'}
               </div>
               <div>
                  <h2 className="font-bold text-slate-900 leading-tight">
                    {stage.startsWith('part1') ? 'Part 1: Introduction' : 
                     stage.startsWith('part2') ? 'Part 2: Long Turn' : 
                     stage.startsWith('part3') ? 'Part 3: Discussion' : 'Processing...'}
                  </h2>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">IELTS Speaking Mock Test</p>
               </div>
            </div>
            
            <button 
                onClick={() => router.push('/dashboard')}
                className="text-xs font-semibold text-slate-400 hover:text-red-500 transition-colors"
            >
                End Session
            </button>
         </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-12">
         {/* Examiner Area */}
         <div className="flex flex-col items-center mb-12">
            <div className={`relative w-40 h-40 rounded-full border-4 transition-all duration-500 flex items-center justify-center bg-white shadow-2xl ${
                isSpeaking ? 'border-primary scale-105 shadow-primary/20' : 'border-slate-100'
            }`}>
                <span className="text-6xl">👨‍🏫</span>
                {isSpeaking && (
                    <div className="absolute inset-0 rounded-full border-4 border-primary/30 animate-ping" />
                )}
                {isRecording && (
                    <div className="absolute -bottom-2 right-0 w-12 h-12 bg-red-500 rounded-full flex items-center justify-center text-white border-4 border-white animate-pulse">
                        <Mic className="w-6 h-6" />
                    </div>
                )}
            </div>
            <div className="mt-6 text-center">
                <h3 className="text-xl font-bold text-slate-900">Examiner Max</h3>
                <p className="text-sm text-slate-500 font-medium h-5">
                    {isSpeaking ? 'Is speaking...' : isRecording ? 'Is listening...' : stage === 'processing' ? 'Is evaluating...' : 'Waiting...'}
                </p>
            </div>
         </div>

         {/* Content Area */}
         <div className="max-w-2xl mx-auto">
            {stage === 'processing' && (
                <div className="bg-white rounded-3xl p-12 shadow-xl border border-slate-100 text-center space-y-6">
                    <Loader2 className="w-16 h-16 text-primary animate-spin mx-auto" />
                    <h2 className="text-2xl font-bold text-slate-900">Calculating your Band Score</h2>
                    <p className="text-slate-500">I'm analyzing your fluency, grammar, and vocabulary across all parts of the test. This will only take a moment.</p>
                </div>
            )}

            {/* Part 1 Display */}
            {stage === 'part1_asking' && (
                <div className="bg-blue-50 border border-blue-100 rounded-2xl p-6 text-center animate-in fade-in slide-in-from-bottom-4">
                    <p className="text-blue-800 font-medium">Listening to examiner question...</p>
                </div>
            )}
            {stage === 'part1_recording' && (
                <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100 text-center space-y-6">
                    <div className="flex justify-center gap-1.5 h-8 items-end">
                        {[1,2,3,4,5,6,7,8].map(i => (
                            <div key={i} className="w-1.5 bg-primary rounded-full animate-bounce" style={{ height: `${Math.random() * 100}%`, animationDelay: `${i * 0.1}s` }} />
                        ))}
                    </div>
                    <p className="text-lg font-medium text-slate-900">Go ahead, answer the question.</p>
                    <p className="text-xs text-slate-400">Silence detection will automatically move to the next question.</p>
                    <button onClick={stopRecording} className="text-primary font-bold text-sm hover:underline">I'm done</button>
                </div>
            )}

            {/* Part 2 Display */}
            {stage === 'part2_prep' && (
                <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100 space-y-6">
                    <div className="flex justify-between items-center mb-4">
                        <span className="px-3 py-1 bg-amber-100 text-amber-700 text-xs font-bold rounded-full uppercase">Preparation Time</span>
                        <div className="flex items-center gap-2 text-2xl font-mono font-bold text-slate-800">
                            <Clock className="w-6 h-6 text-amber-500" />
                            {prepTimeLeft}s
                        </div>
                    </div>
                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100">
                        <h4 className="font-bold text-slate-900 mb-3 text-lg">{testQuestions.part2?.topic}</h4>
                        <ul className="space-y-3">
                            {testQuestions.part2?.bullets.map((b, i) => (
                                <li key={i} className="text-slate-600 flex items-start gap-3">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                                    {b}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <button 
                        onClick={skipP2Prep}
                        className="w-full py-4 flex items-center justify-center gap-2 text-slate-400 hover:text-primary transition-colors text-sm font-semibold"
                    >
                        <SkipForward className="w-4 h-4" />
                        I'm ready, start recording
                    </button>
                </div>
            )}
            {stage === 'part2_recording' && (
                <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100 text-center space-y-8">
                     <div className="space-y-2">
                        <div className="text-5xl font-mono font-bold text-red-500 tabular-nums">
                            {Math.floor(p2RecordingTime / 60)}:{(p2RecordingTime % 60).toString().padStart(2, '0')}
                        </div>
                        <p className="text-xs text-slate-400 uppercase font-bold tracking-widest">Speaking Time</p>
                     </div>
                     
                     <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 text-left">
                        <p className="text-sm font-bold text-slate-400 mb-2 uppercase">Your Topic</p>
                        <p className="font-bold text-slate-800">{testQuestions.part2?.topic}</p>
                     </div>

                     <div className="flex flex-col items-center gap-4">
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div className="bg-red-500 h-full transition-all duration-1000" style={{ width: `${(p2RecordingTime / MAX_PART2_RECORDING_TIME) * 100}%` }} />
                        </div>
                        <p className="text-sm text-slate-500 italic">Try to speak for at least 1 minute 30 seconds.</p>
                     </div>

                     <CtaButton onClick={stopRecording} className="w-full bg-red-500 hover:bg-red-600">
                        <Square className="w-4 h-4 mr-2 fill-current" /> Stop Recording
                     </CtaButton>
                </div>
            )}

            {/* Part 3 Display (Similar to Part 1) */}
            {stage === 'part3_asking' && (
                <div className="bg-blue-50 border border-blue-100 rounded-2xl p-6 text-center animate-in fade-in slide-in-from-bottom-4">
                    <p className="text-blue-800 font-medium">Discussing further...</p>
                </div>
            )}
            {stage === 'part3_recording' && (
                <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100 text-center space-y-6">
                    <div className="flex justify-center gap-1.5 h-8 items-end">
                        {[1,2,3,4,5,6,7,8].map(i => (
                            <div key={i} className="w-1.5 bg-primary rounded-full animate-bounce" style={{ height: `${Math.random() * 100}%`, animationDelay: `${i * 0.1}s` }} />
                        ))}
                    </div>
                    <p className="text-lg font-medium text-slate-900">What do you think about this?</p>
                    <p className="text-xs text-slate-400">Silence detection is active.</p>
                    <button onClick={stopRecording} className="text-primary font-bold text-sm hover:underline">I'm done</button>
                </div>
            )}

            {error && (
                <div className="mt-8 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-sm">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    {error}
                </div>
            )}
         </div>
      </main>
    </div>
  );
}

export default function SpeakingMockTestPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>}>
      <SpeakingMockTestContent />
    </Suspense>
  );
}

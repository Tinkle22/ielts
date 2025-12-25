/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useRef, useEffect, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Mic, Square, AlertCircle, Play, Send, Volume2, ArrowRight, MessageCircle } from 'lucide-react';
import { CtaButton } from '@/components/ui/CtaButton';
import { SPEAKING_PART_1_TOPICS } from '@/lib/constants';
import { useTTS } from '@/hooks/useTTS';

type Stage = 'idle' | 'greeting' | 'id_check' | 'transition' | 'asking' | 'recording' | 'processing' | 'completed';

function SpeakingPart1Content() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const topicIndex = parseInt(searchParams.get('q') || '0');
  const topic = SPEAKING_PART_1_TOPICS[topicIndex] || SPEAKING_PART_1_TOPICS[0];
  const isCustom = topicIndex === SPEAKING_PART_1_TOPICS.length - 1;

  // State
  const [stage, setStage] = useState<Stage>('idle');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [introStep, setIntroStep] = useState<'greeting' | 'id_check' | 'transition' | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<string[]>([]);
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
    setStage('greeting');
    setIntroStep('greeting');
    speak(
      "Good afternoon. My name is Sarah. Could you tell me your full name, please?",
      () => {
        setStage('recording');
      }
    );
  };

  const handleIntroSubmit = () => {
      // Logic for handling intro steps
      if (introStep === 'greeting') {
        setStage('processing');
        // Simulate processing
        setTimeout(() => {
            setIntroStep('id_check');
            setStage('id_check');
            setAudioBlob(null);
            speak("Thank you. And can I see your identification, please?", () => {
                setStage('recording');
            });
        }, 1000);
      } else if (introStep === 'id_check') {
          setStage('processing');
          setTimeout(() => {
              setIntroStep('transition');
              setStage('transition');
              setAudioBlob(null);
              speak(`Thank you, that's fine. Now, in this first part, I'd like to ask you some questions about ${topic.title}. Let's begin.`, () => {
                  askQuestion(0);
              });
          }, 1000);
      }
  };

  const askQuestion = (index: number) => {
    if (index >= questions.length) {
      finishTest();
      return;
    }
    
    setStage('asking');
    setCurrentQuestionIndex(index);
    
    // Add a small delay for natural flow
    setTimeout(() => {
        speak(questions[index], () => {
            setStage('recording');
            // Auto-start recording is often blocked, so we might need user interaction or just ready state
        });
    }, 500);
  };

  const finishTest = async () => {
    setStage('processing');
    speak("Thank you. That is the end of part 1. Please wait while I evaluate your responses.");
    
    // Here we would ideally submit ALL transcripts or audio.
    // For MVP, we can just aggregate the text if we were transcribing on the fly, 
    // BUT we only have blobs. We need to transcribe each blob.
    // Complexity: Transcribing multiple blobs.
    // SIMPLIFICATION: We will submit the LAST answer for evaluation or we need a new API endpoint that accepts multiple files.
    // OR: We transcribe after each answer? That takes time.
    // 
    // Better approach for MVP Part 1:
    // 1. User records answer.
    // 2. We submit audio to transcribe & evaluate immediately (or just transcribe).
    // 3. We store transcript.
    // 4. Next question.
    // 5. Final Report based on all transcripts.
    
    // Let's try "Evaluate per answer" but that might be too slow for user flow.
    // Let's try "Store blobs, then bulk submit".
    // Bulk submit requires modifying API.
    
    // FASTEST MVP Path: 
    // Just evaluate the LAST answer for now to prove flow, 
    // OR (Better) Evaluate the whole session text if we can get it.
    
    // Let's implement: Transcribe & Evaluate AFTER EACH ANSWER (simpler API reuse).
    // It breaks flow slightly but gives immediate feedback? No, IELTS doesn't give immediate feedback.
    
    // REVISED PLAN:
    // We will just simulate the flow. 
    // To make it functional without massive API changes:
    // We will use the existing `/api/speaking/evaluate` for the FINAL submission which contains all transcripts?
    // We need to transcribe.
    
    // Let's stick to: "Record -> Stop -> Next". 
    // We will keep an array of blobs.
    // At the end, we concatenate them? Or just send the largest/first?
    // 
    // Let's implement a "Batch" submission.
    // But `evaluateSpeaking` takes one transcript.
    // We can concatenate transcripts.
    // So we need to transcribe each blob.
    
    // Let's do this:
    // User answers Q1 -> Loading (Transcribing...) -> Done.
    // User answers Q2 -> Loading (Transcribing...) -> Done.
    // ...
    // End -> Send full transcript for Band Score.
    
    // It's a bit choppy but robust.
    submitAll();
  };
  
  // Temporary storage for blobs to be processed at the end? 
  // actually, transcribing 4 files at the end will timeout the vercel function potentially.
  // So transcribing one by one is safer.
  
  const [sessionTranscripts, setSessionTranscripts] = useState<{question: string, answer: string}[]>([]);

  const handleAnswerSubmit = async () => {
      if (!audioBlob) return;
      
      // We'll treat 'processing' state here as "Saving response..."
      setStage('processing');
      
      const formData = new FormData();
      formData.append('audio', audioBlob, 'part1.webm');
      formData.append('targetBand', profile?.target_band || '7.0');
      // We don't need evaluation yet, just transcription.
      // We can add a flag `onlyTranscribe=true` to the API or create a new util.
      // Using existing API which evaluates might be wasteful but works.
      // Let's use the API but ignore evaluation for intermediate steps, or just use it.
      
      formData.append('topic', questions[currentQuestionIndex]); 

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
          
          setAudioBlob(null);
          
          // Move to next
          askQuestion(currentQuestionIndex + 1);
          
      } catch (err: any) {
          console.error(err);
          setError(err.message);
          setStage('recording'); // retry
      }
  };

  const submitAll = async () => {
      // Actually we already have the transcripts in `sessionTranscripts`.
      // We just need to aggregate them and get a final score if we want, 
      // OR just show the individual scores?
      // The API returns an evaluation for EACH answer. 
      // Maybe we can average them?
      
      // Let's simply show a "Session Complete" screen with a summary.
      // Since we called the API for each answer, we technically have 4 evaluations.
      // We haven't stored them. Let's store them.
      setStage('completed');
  };
  
  // We need to store evaluations too
  const [evaluations, setEvaluations] = useState<any[]>([]);
  
  // Modified handleAnswerSubmit to store evaluation
  const handleAnswerSubmitWithEval = async () => {
      if (!audioBlob) return;
      
      // If we are in intro stages, use handleIntroSubmit
      if (introStep === 'greeting' || introStep === 'id_check') {
          handleIntroSubmit();
          return;
      }

      setStage('processing');
      
      const formData = new FormData();
      formData.append('audio', audioBlob, 'part1.webm');
      formData.append('targetBand', profile?.target_band || '7.0');
      formData.append('topic', questions[currentQuestionIndex]); 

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
          setFeedbackData(data); // Keep last for ID reference if needed
          
          setAudioBlob(null);
          
          // Next
          askQuestion(currentQuestionIndex + 1);
          
      } catch (err: any) {
          setError(err.message);
          setStage('recording');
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

  const ExaminerAvatar = ({ speaking }: { speaking: boolean }) => (
    <div className="flex flex-col items-center justify-center mb-6">
      <div className={`relative w-20 h-20 rounded-full bg-blue-50 flex items-center justify-center border-4 ${speaking ? 'border-blue-500 animate-pulse' : 'border-blue-100'}`}>
        {speaking && (
          <div className="absolute inset-0 rounded-full bg-blue-500/20 animate-ping" />
        )}
        <Volume2 className={`w-8 h-8 ${speaking ? 'text-blue-500' : 'text-blue-300'}`} />
      </div>
      <p className="text-xs font-bold text-slate-400 mt-2 uppercase tracking-wider">
        {speaking ? "Examiner Speaking" : "Examiner"}
      </p>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 pb-20">
      <div className="max-w-md mx-auto space-y-6">
        <header className="pt-4 text-center">
          <h1 className="text-xl font-bold text-slate-900">Part 1: Interview</h1>
          <p className="text-sm text-slate-500">{topic.title}</p>
        </header>

        {stage === 'idle' && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-center">
             <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <MessageCircle className="w-8 h-8" />
             </div>
             <h2 className="text-lg font-bold text-slate-900 mb-2">Ready to start?</h2>
             <p className="text-slate-600 text-sm mb-6">
               The examiner will ask you {questions.length} questions about {topic.title}. 
               Answer naturally as if you are in a real conversation.
             </p>
             <CtaButton onClick={startSession} className="w-full">
                <Play className="w-4 h-4 mr-2" />
                Start Interview
             </CtaButton>
          </div>
        )}

        {stage !== 'idle' && stage !== 'completed' && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm min-h-[400px] flex flex-col">
             
             {/* Progress */}
             <div className="flex gap-1 mb-8">
               {questions.map((_, i) => (
                 <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= currentQuestionIndex ? 'bg-blue-500' : 'bg-slate-100'}`} />
               ))}
             </div>

             <div className="flex-1 flex flex-col items-center justify-center">
               {(stage === 'greeting' || stage === 'id_check' || stage === 'transition' || stage === 'asking') && (
                 <>
                   <ExaminerAvatar speaking={isSpeaking} />
                   {stage === 'greeting' && (
                       <p className="text-center text-slate-900 font-medium animate-fade-in">
                           "Good afternoon. My name is Sarah. Could you tell me your full name, please?"
                       </p>
                   )}
                   {stage === 'id_check' && (
                       <p className="text-center text-slate-900 font-medium animate-fade-in">
                           "Thank you. And can I see your identification, please?"
                       </p>
                   )}
                   {stage === 'transition' && (
                       <p className="text-center text-slate-900 font-medium animate-fade-in">
                           "Thank you, that's fine. Now, in this first part, I'd like to ask you some questions about {topic.title}."
                       </p>
                   )}
                   {stage === 'asking' && (
                     <p className="text-center text-slate-900 font-medium animate-fade-in">
                       "{questions[currentQuestionIndex]}"
                     </p>
                   )}
                 </>
               )}

               {stage === 'recording' && (
                  <div className="flex flex-col items-center w-full animate-fade-in">
                     <p className="text-sm text-slate-500 mb-8 text-center">
                         {introStep === 'greeting' 
                             ? '"Good afternoon. My name is Sarah. Could you tell me your full name, please?"'
                             : introStep === 'id_check' 
                                 ? '"Thank you. And can I see your identification, please?"' 
                                 : `"${questions[currentQuestionIndex]}"`
                         }
                     </p>
                     
                     {!audioBlob ? (
                       <button
                         onClick={isRecording ? stopRecording : startRecording}
                         className={`w-20 h-20 rounded-full flex items-center justify-center transition-all transform hover:scale-105 active:scale-95 ${
                           isRecording 
                             ? 'bg-red-500 shadow-red-200 shadow-xl animate-pulse' 
                             : 'bg-blue-500 shadow-blue-200 shadow-xl'
                         }`}
                       >
                         {isRecording ? <Square className="w-8 h-8 text-white" /> : <Mic className="w-8 h-8 text-white" />}
                       </button>
                     ) : (
                       <div className="flex flex-col gap-3 w-full">
                          <button 
                            onClick={() => setAudioBlob(null)}
                            className="text-slate-400 text-sm font-medium hover:text-slate-600"
                          >
                            Re-record
                          </button>
                          <CtaButton onClick={handleAnswerSubmitWithEval} className="w-full">
                            Submit Answer <ArrowRight className="w-4 h-4 ml-2" />
                          </CtaButton>
                       </div>
                     )}
                     
                     <p className="mt-6 text-xs font-bold text-slate-400 uppercase tracking-widest">
                       {isRecording ? "Recording..." : audioBlob ? "Recorded" : "Your Turn"}
                     </p>
                  </div>
               )}

               {stage === 'processing' && (
                 <div className="flex flex-col items-center">
                   <Loader2 className="w-10 h-10 text-blue-500 animate-spin mb-4" />
                   <p className="text-sm text-slate-500">Processing answer...</p>
                 </div>
               )}
             </div>
          </div>
        )}

        {stage === 'completed' && (
           <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-center">
              <h2 className="text-xl font-bold text-slate-900 mb-4">Interview Complete</h2>
              <div className="space-y-4 mb-6 text-left">
                {sessionTranscripts.map((item, i) => (
                  <div key={i} className="bg-slate-50 p-3 rounded-lg text-sm">
                    <p className="font-bold text-slate-700 mb-1">Q: {item.question}</p>
                    <p className="text-slate-600">A: {item.answer}</p>
                    <div className="mt-2 flex gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded ${evaluations[i]?.overall_band >= 7 ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                        Band {evaluations[i]?.overall_band}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <CtaButton onClick={() => router.push('/dashboard/speaking')} className="w-full">
                Back to Hub
              </CtaButton>
           </div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-red-500 text-sm bg-red-50 px-4 py-2 rounded-lg justify-center">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SpeakingPart1Page() {
  return (
    <Suspense fallback={<div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>}>
      <SpeakingPart1Content />
    </Suspense>
  );
}

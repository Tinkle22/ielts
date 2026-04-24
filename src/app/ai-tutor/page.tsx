"use client"

import React, { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  AudioLines,
  Bot,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Lock,
  Mic,
  MessageSquare,
  RefreshCcw,
  Square,
  Sparkles,
  Target,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'
import { useAsyncResource } from '@/hooks/useAsyncResource'

type TutorQuestion = {
  key: string
  prompt: string
}

type TutorTask = {
  id: string
  title: string
}

type LessonMessage = {
  id: string
  role: 'assistant' | 'user'
  content: string
}

type TutorStateResponse = {
  eligibility: {
    eligible: boolean
    reason: string
    selectedDays: number | null
    expiryDate: string | null
  }
  tokens: {
    daily_token_limit: number
    tokens_used: number
    tokens_remaining: number
  } | null
  subscription: {
    selected_days: number | null
    purchase_date: string | null
    expiry_date: string | null
  } | null
  profile: {
    target_band?: string | null
    current_estimated_band?: number | null
    main_weaknesses?: string[] | null
    preferred_focus?: string | null
  } | null
  latestPlan: {
    id: string
    title: string
    plan_days: number
    summary?: string | null
    priority_areas?: string[]
    created_at: string
  } | null
  assessment: {
    started: boolean
    completed: boolean
    questions: TutorQuestion[]
  }
  today: {
    day_number: number
    focus: string
    speaking_tasks: TutorTask[]
    writing_tasks: TutorTask[]
    checkpoint: string
    mini_tip: string
    encouragement: string
    progress_key?: string
    completed_task_ids?: string[]
  } | null
  progress: {
    completedTasks: number
    totalTasks: number
    percentComplete: number
  }
}

type ChatMode = 'guided_lecture' | 'follow_up' | 'explain_weakness' | 'revise_today_tasks'

const LOCKED_MESSAGE = 'Unlock AI Tutor with a 7+ day plan'
const TOKENS_EXHAUSTED_MESSAGE =
  "You've used your tutor tokens for today. Come back tomorrow for your next guided session."
const MAX_VOICE_RECORDING_SECONDS = 180

const CHAT_MODE_GUIDE: Record<
  ChatMode,
  { label: string; purpose: string; expectedOutput: string; tokenHint: string }
> = {
  guided_lecture: {
    label: 'Live lecture mode',
    purpose: 'Best for guided teaching with explanation, examples, and practice prompts.',
    expectedOutput: 'Tutor teaches and asks you to respond.',
    tokenHint: '1 token per turn',
  },
  follow_up: {
    label: 'Ask follow-up question',
    purpose: 'Use when something from the lesson is unclear.',
    expectedOutput: 'Short direct clarification.',
    tokenHint: '1 token per turn',
  },
  explain_weakness: {
    label: 'Explain my weakness',
    purpose: 'Get targeted coaching on one weak area.',
    expectedOutput: 'Root-cause explanation + correction strategy.',
    tokenHint: '1 token per turn',
  },
  revise_today_tasks: {
    label: "Revise today's tasks",
    purpose: 'Rebuild your speaking/writing tasks for today.',
    expectedOutput: 'Updated task list for the same day.',
    tokenHint: '1 token per turn',
  },
}

export default function AITutorPage() {
  const { user, loading: authLoading } = useAuth()
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)
  const [assessmentStep, setAssessmentStep] = useState(0)
  const [assessmentDraft, setAssessmentDraft] = useState<Record<string, unknown>>({})
  const [assessmentInput, setAssessmentInput] = useState('')
  const [assessmentLoading, setAssessmentLoading] = useState(false)
  const [planLoading, setPlanLoading] = useState(false)
  const [chatLoading, setChatLoading] = useState(false)
  const [chatMode, setChatMode] = useState<ChatMode>('guided_lecture')
  const [chatInput, setChatInput] = useState('')
  const [lessonMessages, setLessonMessages] = useState<LessonMessage[]>([])
  const [lastVoiceTranscript, setLastVoiceTranscript] = useState('')
  const [isVoiceRecording, setIsVoiceRecording] = useState(false)
  const [voiceSeconds, setVoiceSeconds] = useState(0)
  const [voiceTranscribing, setVoiceTranscribing] = useState(false)
  const [completedTaskIds, setCompletedTaskIds] = useState<string[]>([])
  const [taskMutationLoading, setTaskMutationLoading] = useState<string | null>(null)
  const voiceRecorderRef = useRef<MediaRecorder | null>(null)
  const voiceChunksRef = useRef<Blob[]>([])
  const voiceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const { data, isLoading, error, reload } = useAsyncResource<TutorStateResponse>(
    async (signal) => {
      if (!user) throw new Error('Sign in required.')
      const response = await fetch('/api/ai-tutor/state', { signal })
      const payload = (await response.json()) as TutorStateResponse | { error?: string }
      if (!response.ok) {
        throw new Error((payload as { error?: string }).error || 'Failed to load AI Tutor state.')
      }
      return payload as TutorStateResponse
    },
    {
      enabled: Boolean(user),
      watch: [user?.id],
      pageKey: 'ai-tutor-state',
      timeoutMs: 15000,
    }
  )

  React.useEffect(() => {
    if (data?.today?.completed_task_ids) {
      setCompletedTaskIds(data.today.completed_task_ids)
    } else {
      setCompletedTaskIds([])
    }
  }, [data?.today?.progress_key, data?.today?.completed_task_ids])

  const eligible = Boolean(data?.eligibility?.eligible)
  const remainingTokens = data?.tokens?.tokens_remaining ?? 0
  const exhausted = eligible && remainingTokens <= 0
  const weakAreas = Array.isArray(data?.profile?.main_weaknesses)
    ? data?.profile?.main_weaknesses ?? []
    : []

  const progressLabel = useMemo(() => {
    if (!data?.progress) return '0%'
    return `${data.progress.percentComplete}%`
  }, [data?.progress])

  const tokensUsed = data?.tokens?.tokens_used ?? 0
  const tokenLimit = data?.tokens?.daily_token_limit ?? 0
  const tokenUsagePercent =
    tokenLimit > 0 ? Math.min(Math.round((tokensUsed / tokenLimit) * 100), 100) : 0

  const formatVoiceTime = (seconds: number) => {
    const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
    const ss = String(seconds % 60).padStart(2, '0')
    return `${mm}:${ss}`
  }

  const clearVoiceTimer = () => {
    if (voiceTimerRef.current) {
      clearInterval(voiceTimerRef.current)
      voiceTimerRef.current = null
    }
  }

  const stopVoiceRecording = () => {
    if (voiceRecorderRef.current && voiceRecorderRef.current.state === 'recording') {
      voiceRecorderRef.current.stop()
    }
    setIsVoiceRecording(false)
    clearVoiceTimer()
  }

  const startVoiceRecording = async () => {
    if (chatMode !== 'guided_lecture') {
      setActionError('Voice speaking practice is available in Live lecture mode.')
      return
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setActionError('Microphone is not supported in this browser.')
      return
    }

    setActionError(null)
    setActionSuccess(null)
    setLastVoiceTranscript('')
    setVoiceSeconds(0)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      voiceRecorderRef.current = recorder
      voiceChunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          voiceChunksRef.current.push(event.data)
        }
      }

      recorder.onstop = async () => {
        clearVoiceTimer()
        setIsVoiceRecording(false)
        stream.getTracks().forEach((track) => track.stop())

        const audioBlob = new Blob(voiceChunksRef.current, { type: 'audio/webm' })
        if (audioBlob.size === 0) {
          setActionError('No voice captured. Please try speaking a bit longer.')
          return
        }

        setVoiceTranscribing(true)
        try {
          const formData = new FormData()
          formData.append('mode', 'transcribe')
          formData.append('audio', audioBlob, 'ai-tutor-voice.webm')

          const response = await fetch('/api/speaking/evaluate', {
            method: 'POST',
            body: formData,
          })
          const payload = await response.json()
          if (!response.ok) {
            throw new Error(payload?.error || 'Failed to transcribe voice response.')
          }

          const transcript = typeof payload?.transcript === 'string' ? payload.transcript.trim() : ''
          if (!transcript) {
            throw new Error('Could not detect speech clearly. Please try again.')
          }

          setLastVoiceTranscript(transcript)
          setChatInput(transcript)
          setActionSuccess('Voice response captured. Review and send it to your tutor.')
        } catch (voiceError) {
          const message =
            voiceError instanceof Error ? voiceError.message : 'Failed to process voice response.'
          setActionError(message)
        } finally {
          setVoiceTranscribing(false)
        }
      }

      recorder.start()
      setIsVoiceRecording(true)
      voiceTimerRef.current = setInterval(() => {
        setVoiceSeconds((prev) => {
          if (prev + 1 >= MAX_VOICE_RECORDING_SECONDS) {
            stopVoiceRecording()
            return MAX_VOICE_RECORDING_SECONDS
          }
          return prev + 1
        })
      }, 1000)
    } catch (recordError) {
      const message =
        recordError instanceof Error ? recordError.message : 'Could not access microphone.'
      setActionError(message)
      setIsVoiceRecording(false)
      clearVoiceTimer()
    }
  }

  React.useEffect(() => {
    return () => {
      clearVoiceTimer()
      if (voiceRecorderRef.current && voiceRecorderRef.current.state === 'recording') {
        voiceRecorderRef.current.stop()
      }
    }
  }, [])

  const handleAssessmentSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!assessmentInput.trim()) return
    setAssessmentLoading(true)
    setActionError(null)
    setActionSuccess(null)
    try {
      const response = await fetch('/api/ai-tutor/assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: assessmentStep,
          answer: assessmentInput.trim(),
          assessmentDraft,
        }),
      })
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload?.message || payload?.error || 'Failed to submit assessment response.')
      }

      setAssessmentDraft((prev) => ({ ...prev, ...(payload.assessment ?? {}) }))
      setAssessmentInput('')
      setAssessmentStep(payload.next_step ?? assessmentStep + 1)
      if (payload.completed) {
        setActionSuccess('Assessment complete. Generate your personalized plan next.')
      } else {
        setActionSuccess("Great. Let's continue your assessment.")
      }
      await reload()
    } catch (submitError) {
      const message =
        submitError instanceof Error ? submitError.message : 'Failed to submit assessment response.'
      setActionError(message)
    } finally {
      setAssessmentLoading(false)
    }
  }

  const handleGeneratePlan = async () => {
    setPlanLoading(true)
    setActionError(null)
    setActionSuccess(null)
    try {
      const response = await fetch('/api/ai-tutor/plan/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceRegenerate: true }),
      })
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload?.message || payload?.error || 'Failed to generate tutor plan.')
      }
      setActionSuccess('Your personalized AI Tutor plan is ready.')
      await reload()
    } catch (planError) {
      const message = planError instanceof Error ? planError.message : 'Failed to generate tutor plan.'
      setActionError(message)
    } finally {
      setPlanLoading(false)
    }
  }

  const handleTutorChat = async (presetMessage?: string) => {
    const outgoingMessage = (presetMessage ?? chatInput).trim()
    if (!outgoingMessage) return
    const historyForRequest = [...lessonMessages, { id: 'pending-user', role: 'user' as const, content: outgoingMessage }]
      .slice(-6)
      .map((item) => ({
        role: item.role,
        content: item.content,
      }))

    setChatLoading(true)
    setActionError(null)
    setActionSuccess(null)

    setLessonMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        content: outgoingMessage,
      },
    ])

    try {
      const response = await fetch('/api/ai-tutor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: chatMode,
          message: outgoingMessage,
          context: {
            lessonFocus: data?.today?.focus ?? '',
            weakAreas,
            history: historyForRequest,
          },
        }),
      })
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload?.message || payload?.error || 'Failed to send tutor message.')
      }
      setLessonMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: payload.reply || 'Your tutor replied.',
        },
      ])
      if (!presetMessage) {
        setChatInput('')
      }
      if (outgoingMessage === lastVoiceTranscript) {
        setLastVoiceTranscript('')
      }
      await reload()
    } catch (chatError) {
      const message = chatError instanceof Error ? chatError.message : 'Failed to send tutor message.'
      setActionError(message)
    } finally {
      setChatLoading(false)
    }
  }

  const toggleTask = async (taskId: string, dayNumber: number) => {
    if (taskMutationLoading) return
    const nextCompleted = !completedTaskIds.includes(taskId)
    setTaskMutationLoading(taskId)
    setActionError(null)
    try {
      const response = await fetch('/api/ai-tutor/tasks/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dayNumber,
          taskId,
          completed: nextCompleted,
        }),
      })
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload?.message || payload?.error || 'Failed to update task.')
      }
      setCompletedTaskIds(payload.completed_task_ids ?? [])
      await reload()
    } catch (taskError) {
      const message = taskError instanceof Error ? taskError.message : 'Failed to update task.'
      setActionError(message)
    } finally {
      setTaskMutationLoading(null)
    }
  }

  if (authLoading || (isLoading && !data)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
        <InlineAsyncState title="Sign in required" message="Please sign in to access AI Tutor." />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
        <InlineAsyncState title="Could not load AI Tutor" message={error || 'Please try again.'} onRetry={reload} />
      </div>
    )
  }

  const currentQuestion = data.assessment.questions[assessmentStep] ?? null
  const assessmentTotal = data.assessment.questions.length
  const assessmentCurrent = Math.min(assessmentStep + 1, assessmentTotal)
  const assessmentProgressPercent =
    assessmentTotal > 0 ? Math.min(Math.round((assessmentCurrent / assessmentTotal) * 100), 100) : 0

  const hasPlan = Boolean(data.latestPlan)
  const hasLessonStarted = lessonMessages.length > 0
  const workflowSteps = [
    {
      key: 'assessment',
      label: 'Assessment',
      description: 'Tell the tutor your goal and challenges.',
      done: data.assessment.completed,
      active: !data.assessment.completed,
    },
    {
      key: 'plan',
      label: 'Plan',
      description: 'Generate a personalized day-by-day strategy.',
      done: hasPlan,
      active: data.assessment.completed && !hasPlan,
    },
    {
      key: 'lesson',
      label: 'Lesson',
      description: 'Join an interactive lecture and respond.',
      done: hasLessonStarted,
      active: hasPlan && !hasLessonStarted,
    },
    {
      key: 'checkpoint',
      label: 'Checkpoints',
      description: 'Tick off today’s speaking and writing tasks.',
      done: data.progress.percentComplete > 0,
      active: hasLessonStarted,
    },
  ]

  const nextAction = !data.assessment.completed
    ? {
        title: 'Continue Assessment',
        detail: `Answer question ${assessmentCurrent} of ${assessmentTotal} to unlock your personalized plan.`,
      }
    : !hasPlan
    ? {
        title: 'Generate Your Plan',
        detail: 'Create your personalized study structure before starting lessons.',
      }
    : !hasLessonStarted
    ? {
        title: 'Start Today’s Interactive Lesson',
        detail: 'Open live lecture mode and begin your first guided exchange.',
      }
    : {
        title: 'Continue Your Lesson Flow',
        detail: 'Reply to your tutor and complete checkpoints to track progress.',
      }
  const selectedModeGuide = CHAT_MODE_GUIDE[chatMode]
  const canSendLessonReply = chatInput.trim().length > 0 && !chatLoading && !exhausted

  return (
    <div className="pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Your AI IELTS Tutor</h1>
            <p className="mt-1 text-sm text-slate-600">
              Structured daily coaching for Speaking and Writing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="small"
              className="h-10 whitespace-nowrap"
              onClick={() => {
                void reload()
              }}
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </Button>
            <Link href="/dashboard">
              <Button variant="outline" size="small" className="h-10 whitespace-nowrap">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 pt-6 sm:px-6">
        <section className="surface-card rounded-3xl border-blue-100 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.11em] text-blue-700">Tutor Tokens</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {data.tokens ? `${data.tokens.tokens_remaining}/${data.tokens.daily_token_limit}` : '--'}
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-blue-100">
                <div
                  className="h-full rounded-full bg-linear-to-r from-blue-500 to-indigo-600 transition-all duration-500"
                  style={{ width: `${tokenUsagePercent}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-blue-800">
                {data.tokens ? `${tokensUsed} used today (${tokenUsagePercent}%)` : 'Token usage unavailable'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">Plan Duration</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {data.subscription?.selected_days ?? '--'} days
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Personalized coaching intensity adjusts to your purchased duration.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">Expiry</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {data.subscription?.expiry_date
                  ? new Date(data.subscription.expiry_date).toLocaleDateString()
                  : '--'}
              </p>
              <p className="mt-2 text-xs text-slate-600">Your tutor remains active until your access expires.</p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-white/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">What To Do Next</p>
            <p className="mt-1 text-base font-semibold text-slate-900">{nextAction.title}</p>
            <p className="mt-1 text-sm text-slate-600">{nextAction.detail}</p>
          </div>
        </section>

        <section className="surface-card rounded-3xl border-slate-200 p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">Tutor Workflow</p>
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {workflowSteps.map((step, index) => (
              <div
                key={step.key}
                className={`rounded-2xl border p-4 transition ${
                  step.active
                    ? 'border-blue-300 bg-blue-50/70'
                    : step.done
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">
                  Step {index + 1}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{step.label}</p>
                <p className="mt-1 text-xs text-slate-600">{step.description}</p>
                <p
                  className={`mt-2 text-xs font-semibold ${
                    step.done ? 'text-emerald-700' : step.active ? 'text-blue-700' : 'text-slate-500'
                  }`}
                >
                  {step.done ? 'Completed' : step.active ? 'Current focus' : 'Upcoming'}
                </p>
              </div>
            ))}
          </div>
        </section>

        {actionError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {actionError}
          </div>
        ) : null}
        {actionSuccess ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            {actionSuccess}
          </div>
        ) : null}

        {!eligible ? (
          <section className="surface-card relative overflow-hidden rounded-3xl border-amber-200 p-0">
            <div className="pointer-events-none absolute inset-0 bg-white/80 backdrop-blur-sm" />
            <div className="pointer-events-none grid gap-4 p-6 opacity-70 sm:grid-cols-2 sm:p-8">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 blur-[1px]">
                <h3 className="text-lg font-semibold text-slate-900">Today&apos;s Tasks</h3>
                <ul className="mt-3 space-y-2 text-sm text-slate-600">
                  <li>Speaking Part 2 fluency drill</li>
                  <li>Writing coherence edit challenge</li>
                  <li>Vocabulary expansion exercise</li>
                </ul>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 blur-[1px]">
                <h3 className="text-lg font-semibold text-slate-900">Progress Tracker</h3>
                <div className="mt-3 h-2.5 rounded-full bg-slate-100">
                  <div className="h-full w-1/3 rounded-full bg-blue-500" />
                </div>
              </div>
            </div>
            <div className="relative z-10 flex flex-col items-center justify-center gap-4 px-6 py-10 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-amber-300 bg-amber-50 text-amber-700">
                <Lock className="h-6 w-6" />
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">{LOCKED_MESSAGE}</h2>
              <p className="max-w-xl text-sm text-slate-600">
                AI Tutor is available to active users on 7+ day plans. Upgrade to get a personalized daily coach.
              </p>
              <Link href="/#pricing">
                <Button className="h-11 whitespace-nowrap px-5">Upgrade to Access AI Tutor</Button>
              </Link>
            </div>
          </section>
        ) : (
          <>
            {exhausted ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
                {TOKENS_EXHAUSTED_MESSAGE}
              </div>
            ) : null}

            <section className="grid gap-6 lg:grid-cols-2">
              <article className="surface-card rounded-3xl p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Bot className="h-5 w-5 text-blue-600" />
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">Tutor Introduction</h2>
                </div>
                <p className="text-sm leading-relaxed text-slate-600">
                  I&apos;ll guide your Speaking and Writing prep day-by-day, focusing on your biggest score blockers and the fastest path to your target band.
                </p>
                <p className="mt-3 text-sm font-medium text-blue-700">
                  {data.profile?.current_estimated_band
                    ? `Current estimated level: Band ${data.profile.current_estimated_band}`
                    : 'Current estimated level will be refined during assessment.'}
                </p>
              </article>

              <article className="surface-card rounded-3xl p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Target className="h-5 w-5 text-indigo-600" />
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">Assessment Status</h2>
                </div>
                <p className="text-sm text-slate-600">
                  {data.assessment.completed
                    ? 'Assessment complete. Your tutor plan is personalized.'
                    : 'Complete your assessment to unlock a personalized plan.'}
                </p>
                {!data.assessment.completed ? (
                  <form onSubmit={handleAssessmentSubmit} className="mt-4 space-y-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">
                          Assessment Progress
                        </p>
                        <p className="text-xs font-semibold text-slate-600">
                          {assessmentCurrent}/{assessmentTotal}
                        </p>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-linear-to-r from-indigo-500 to-blue-500 transition-all duration-500"
                          style={{ width: `${assessmentProgressPercent}%` }}
                        />
                      </div>
                    </div>
                    <p className="text-sm font-medium text-slate-800">
                      {currentQuestion?.prompt ?? 'Assessment complete.'}
                    </p>
                    <p className="text-xs text-slate-600">
                      Share concise real answers so your plan matches your exam timeline and weak areas.
                    </p>
                    <input
                      value={assessmentInput}
                      onChange={(event) => setAssessmentInput(event.target.value)}
                      placeholder="Type your answer..."
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      disabled={assessmentLoading}
                    />
                    <Button
                      type="submit"
                      className="h-10 whitespace-nowrap"
                      disabled={assessmentLoading}
                    >
                      {assessmentLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                      Save Answer
                    </Button>
                  </form>
                ) : null}
                <div className="mt-4">
                  <Button
                    className="h-10 whitespace-nowrap"
                    onClick={handleGeneratePlan}
                    disabled={planLoading || exhausted || !data.assessment.completed}
                  >
                    {planLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarClock className="h-4 w-4" />}
                    Generate Personalized Plan
                  </Button>
                  <p className="mt-2 text-xs text-slate-600">
                    {data.assessment.completed
                      ? 'Ready to generate your personalized day-by-day tutor plan.'
                      : 'Finish the assessment first to unlock plan generation.'}
                  </p>
                </div>
              </article>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <article className="surface-card rounded-3xl p-6">
                <div className="mb-3 flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-emerald-600" />
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">Personalized Plan Summary</h2>
                </div>
                <p className="mb-3 text-xs text-slate-600">
                  This is your strategy blueprint. Use it to understand the focus areas behind each daily lesson.
                </p>
                {data.latestPlan ? (
                  <>
                    <p className="text-base font-semibold text-slate-900">{data.latestPlan.title}</p>
                    <p className="mt-2 text-sm text-slate-600">{data.latestPlan.summary}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(data.latestPlan.priority_areas ?? []).map((area) => (
                        <span
                          key={area}
                          className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-600">
                    Your plan will appear here after assessment and plan generation.
                  </p>
                )}
              </article>

              <article className="surface-card rounded-3xl p-6">
                <div className="mb-3 flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-violet-600" />
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">Interactive Lesson Studio</h2>
                </div>
                <div className="space-y-3">
                  <select
                    value={chatMode}
                    onChange={(event) => {
                      const nextMode = event.target.value as ChatMode
                      setChatMode(nextMode)
                      if (nextMode !== 'guided_lecture') {
                        setLastVoiceTranscript('')
                        if (isVoiceRecording) {
                          stopVoiceRecording()
                        }
                      }
                    }}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    disabled={chatLoading || exhausted}
                  >
                    <option value="guided_lecture">Live lecture mode</option>
                    <option value="follow_up">Ask follow-up question</option>
                    <option value="explain_weakness">Explain my weakness</option>
                    <option value="revise_today_tasks">Revise today&apos;s tasks</option>
                  </select>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">
                      Selected Mode
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{selectedModeGuide.label}</p>
                    <p className="mt-1 text-xs text-slate-600">{selectedModeGuide.purpose}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Output: {selectedModeGuide.expectedOutput} | Cost: {selectedModeGuide.tokenHint}
                    </p>
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">Quick Actions</p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="small"
                      className="h-9 whitespace-nowrap"
                      onClick={() =>
                        void handleTutorChat(
                          "Start today's interactive lesson. Teach one core speaking or writing concept, show an example, then ask me to respond."
                        )
                      }
                      disabled={chatLoading || exhausted}
                    >
                      Start Today&apos;s Lesson
                    </Button>
                    <Button
                      variant="outline"
                      size="small"
                      className="h-9 whitespace-nowrap"
                      onClick={() =>
                        void handleTutorChat(
                          'Give me a quick IELTS drill from today and then challenge me with one follow-up question.'
                        )
                      }
                      disabled={chatLoading || exhausted}
                    >
                      Give Me A Drill
                    </Button>
                  </div>
                  {chatMode === 'guided_lecture' ? (
                    <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-blue-900">Voice Speaking Practice</p>
                        <span className="text-xs font-semibold text-blue-700">
                          {isVoiceRecording ? `Recording ${formatVoiceTime(voiceSeconds)}` : 'Ready'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-blue-800/90">
                        Speak your answer naturally, then send the transcript to continue the lesson like a live speaking class.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {!isVoiceRecording ? (
                          <Button
                            variant="outline"
                            size="small"
                            className="h-9 whitespace-nowrap border-blue-300 bg-white text-blue-800 hover:bg-blue-100"
                            onClick={() => {
                              void startVoiceRecording()
                            }}
                            disabled={chatLoading || exhausted || voiceTranscribing}
                          >
                            {voiceTranscribing ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Mic className="h-4 w-4" />
                            )}
                            {voiceTranscribing ? 'Transcribing...' : 'Start Speaking'}
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="small"
                            className="h-9 whitespace-nowrap border-rose-300 bg-white text-rose-700 hover:bg-rose-50"
                            onClick={stopVoiceRecording}
                            disabled={voiceTranscribing}
                          >
                            <Square className="h-4 w-4" />
                            Stop Recording
                          </Button>
                        )}
                        {lastVoiceTranscript ? (
                          <Button
                            size="small"
                            className="h-9 whitespace-nowrap"
                            onClick={() => {
                              void handleTutorChat(lastVoiceTranscript)
                            }}
                            disabled={chatLoading || exhausted || voiceTranscribing}
                          >
                            <AudioLines className="h-4 w-4" />
                            Send Voice Reply
                          </Button>
                        ) : null}
                      </div>
                      {lastVoiceTranscript ? (
                        <p className="mt-3 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs text-slate-700">
                          <span className="font-semibold text-slate-900">Transcript:</span> {lastVoiceTranscript}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="max-h-72 space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                    {lessonMessages.length === 0 ? (
                      <div className="space-y-2 text-sm text-slate-600">
                        <p className="font-medium text-slate-800">How this lesson works:</p>
                        <p>1. Start a lesson or drill from Quick Actions.</p>
                        <p>2. Read the tutor explanation and answer back.</p>
                        <p>3. Use voice practice in Live lecture mode for speaking drills.</p>
                      </div>
                    ) : (
                      lessonMessages.map((message) => (
                        <div
                          key={message.id}
                          className={`max-w-[92%] rounded-2xl px-3 py-2.5 text-sm leading-relaxed ${
                            message.role === 'assistant'
                              ? 'mr-auto border border-blue-100 bg-blue-50 text-blue-900'
                              : 'ml-auto border border-slate-200 bg-white text-slate-800'
                          }`}
                        >
                          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                            {message.role === 'assistant' ? 'AI Tutor' : 'You'}
                          </p>
                          <p className="whitespace-pre-wrap">{message.content}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">
                      Your Reply
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Respond with one clear answer. The tutor will adapt the next teaching step from your reply.
                    </p>
                  </div>
                  <textarea
                    value={chatInput}
                    onChange={(event) => setChatInput(event.target.value)}
                    rows={3}
                    placeholder="Reply to the tutor to continue the lesson..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    disabled={chatLoading || exhausted}
                  />
                  <Button
                    className="h-10 whitespace-nowrap"
                    onClick={() => {
                      void handleTutorChat()
                    }}
                    disabled={!canSendLessonReply}
                  >
                    {chatLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    Send Lesson Reply
                  </Button>
                  {!chatInput.trim() ? (
                    <p className="text-xs text-slate-500">Type or record a response to continue the lesson.</p>
                  ) : null}
                </div>
              </article>
            </section>

            <section className="grid gap-6 lg:grid-cols-3">
              <article className="surface-card rounded-3xl p-6 lg:col-span-2">
                <div className="mb-3 flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-blue-600" />
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                    {data.today ? `Day ${data.today.day_number} Lecture Checkpoints` : 'Today Lecture Checkpoints'}
                  </h2>
                </div>
                {data.today ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">Today&apos;s Goal</p>
                      <p className="mt-1 text-sm text-slate-700">
                        Complete these checkpoints after your lesson exchange so the tutor can track progress accurately.
                      </p>
                    </div>
                    <p className="text-sm font-medium text-blue-700">Focus: {data.today.focus}</p>
                    <div>
                      <p className="mb-2 text-sm font-semibold text-slate-900">Speaking</p>
                      <div className="space-y-2">
                        {data.today.speaking_tasks.map((task) => (
                          <label
                            key={task.id}
                            className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
                          >
                            <input
                              type="checkbox"
                              checked={completedTaskIds.includes(task.id)}
                              onChange={() => toggleTask(task.id, data.today?.day_number ?? 1)}
                              disabled={taskMutationLoading === task.id}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>{task.title}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-2 text-sm font-semibold text-slate-900">Writing</p>
                      <div className="space-y-2">
                        {data.today.writing_tasks.map((task) => (
                          <label
                            key={task.id}
                            className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
                          >
                            <input
                              type="checkbox"
                              checked={completedTaskIds.includes(task.id)}
                              onChange={() => toggleTask(task.id, data.today?.day_number ?? 1)}
                              disabled={taskMutationLoading === task.id}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>{task.title}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-xl border border-blue-100 bg-blue-50 px-3.5 py-3 text-sm text-blue-800">
                      <p className="font-semibold">Mini tip:</p>
                      <p>{data.today.mini_tip}</p>
                    </div>
                    <p className="text-sm text-slate-600">{data.today.encouragement}</p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-600">Generate your plan to unlock today&apos;s guided lesson checkpoints.</p>
                )}
              </article>

              <article className="surface-card rounded-3xl p-6">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Weak Areas</h2>
                <p className="mt-1 text-xs text-slate-600">
                  These are your priority coaching targets. Use &quot;Explain my weakness&quot; mode for any item below.
                </p>
                {weakAreas.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {weakAreas.map((area) => (
                      <li key={area} className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                        {area}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-slate-600">Your weak areas will appear after assessment.</p>
                )}
                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-slate-900">Progress Tracker</h3>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-blue-500 to-indigo-600 transition-all duration-500"
                      style={{ width: progressLabel }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-600">
                    {data.progress.completedTasks}/{data.progress.totalTasks} tasks complete ({progressLabel})
                  </p>
                </div>
              </article>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

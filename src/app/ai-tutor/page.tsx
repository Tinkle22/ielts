"use client"

import React, { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  AudioLines,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Lock,
  Mic,
  MessageSquare,
  RefreshCcw,
  Square,
  Sparkles,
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
  {
    label: string
    icon: string
    purpose: string
    expectedOutput: string
    tokenHint: string
    placeholder: string
    quickActions: { label: string; prompt: string }[]
  }
> = {
  guided_lecture: {
    label: 'Live Lecture',
    icon: '🎓',
    purpose: 'Guided teaching with explanation, examples and a practice prompt.',
    expectedOutput: 'Tutor teaches a concept then asks you to respond.',
    tokenHint: '1 token / turn',
    placeholder: 'Reply to your tutor… (⌘↵ to send)',
    quickActions: [
      {
        label: "Start today's lesson",
        prompt:
          "Start today's interactive lesson. Teach one core IELTS speaking or writing concept relevant to my plan, show a clear example, then ask me to respond.",
      },
      {
        label: 'Give me a drill',
        prompt:
          'Give me a timed IELTS speaking drill — state the topic, give me 1 minute to think, then tell me what to focus on in my answer.',
      },
      {
        label: 'Vocabulary boost',
        prompt:
          'Teach me 5 high-scoring IELTS vocabulary words or collocations relevant to my weak areas. Show each in an example sentence and ask me to use one.',
      },
      {
        label: 'Band 7 model answer',
        prompt:
          "Show me a Band 7 model answer for today's topic. Annotate it with what makes each part strong, then ask me to attempt my own version.",
      },
    ],
  },
  follow_up: {
    label: 'Follow-up',
    icon: '💬',
    purpose: 'Ask about anything from the lesson you found unclear or want more depth on.',
    expectedOutput: 'Short, direct clarification or deeper explanation.',
    tokenHint: '1 token / turn',
    placeholder: 'What part of the lesson needs more explanation?',
    quickActions: [
      {
        label: 'Why did I lose marks?',
        prompt:
          'Look at my last response and explain specifically why it would lose marks in IELTS. Be direct and precise.',
      },
      {
        label: 'Give me a better example',
        prompt:
          'Give me a stronger example of what you just taught. Make it Band 8-level and explain the key differences from a weaker answer.',
      },
      {
        label: 'Simplify this concept',
        prompt:
          "Explain the last concept again but simpler — like I'm hearing it for the first time. Use an analogy if it helps.",
      },
    ],
  },
  explain_weakness: {
    label: 'Weakness Coach',
    icon: '🎯',
    purpose: 'Deep dive into one of your identified weak areas for root-cause coaching.',
    expectedOutput: 'Root-cause analysis + a concrete correction strategy.',
    tokenHint: '1 token / turn',
    placeholder: 'Tell me which weakness to focus on, or I\'ll pick your top one…',
    quickActions: [
      {
        label: 'Coach my top weakness',
        prompt:
          'Based on my profile, pick my single biggest IELTS weakness and give me a root-cause explanation of why it hurts my score, then a step-by-step correction strategy.',
      },
      {
        label: 'Coherence & cohesion fix',
        prompt:
          'Explain exactly how coherence and cohesion issues affect IELTS Writing band scores. Give me 3 specific techniques I can apply immediately.',
      },
      {
        label: 'Fluency & pronunciation',
        prompt:
          'Break down my speaking fluency weaknesses. What common patterns cause Band 5-6 speakers to stall, and what are the fastest fixes?',
      },
      {
        label: 'Lexical resource boost',
        prompt:
          'My lexical resource is limiting my score. Give me a targeted coaching session on upgrading my word choices — include common mistakes and high-scoring alternatives.',
      },
    ],
  },
  revise_today_tasks: {
    label: 'Revise Tasks',
    icon: '🔄',
    purpose: "Rebuild or swap today's tasks if they don't fit your current energy or schedule.",
    expectedOutput: 'A revised task list with adjusted focus for today.',
    tokenHint: '1 token / turn',
    placeholder: "Tell me what's not working with today's tasks…",
    quickActions: [
      {
        label: 'Shorter tasks please',
        prompt:
          "Today's tasks feel too long. Give me shorter, sharper 10-minute versions of each task that still hit the same learning goals.",
      },
      {
        label: 'Focus on speaking only',
        prompt:
          "Revise today's plan to be speaking-only. Replace any writing tasks with equivalent speaking drills targeting the same skills.",
      },
      {
        label: 'Focus on writing only',
        prompt:
          "Revise today's plan to be writing-only. Replace any speaking tasks with writing exercises targeting the same skills.",
      },
      {
        label: 'Make it harder',
        prompt:
          "Today's tasks feel too easy. Upgrade each one to a Band 7+ challenge level. Keep the same focus areas but increase the difficulty.",
      },
    ],
  },
}

/** Renders AI markdown-style text into styled JSX elements */
function formatMessage(content: string): React.ReactNode {
  const lines = content.split('\n')
  const nodes: React.ReactNode[] = []
  let i = 0

  const parseInline = (text: string): React.ReactNode => {
    // Bold **text**
    const parts = text.split(/(\*\*[^*]+\*\*)/g)
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>
      }
      return part
    })
  }

  while (i < lines.length) {
    const line = lines[i]

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      nodes.push(<hr key={i} className="my-3 border-blue-100" />)
      i++
      continue
    }

    // H2 heading ##
    if (line.startsWith('## ')) {
      nodes.push(
        <p key={i} className="mt-3 mb-1 text-[11px] font-bold uppercase tracking-widest text-blue-600">
          {line.slice(3)}
        </p>
      )
      i++
      continue
    }

    // H3 heading ###
    if (line.startsWith('### ')) {
      nodes.push(
        <p key={i} className="mt-2 mb-0.5 text-xs font-bold text-slate-700">
          {line.slice(4)}
        </p>
      )
      i++
      continue
    }

    // Bullet list item
    if (/^[-*] /.test(line)) {
      const bullets: string[] = []
      while (i < lines.length && /^[-*] /.test(lines[i])) {
        bullets.push(lines[i].replace(/^[-*] /, ''))
        i++
      }
      nodes.push(
        <ul key={`ul-${i}`} className="my-1.5 space-y-1 pl-3">
          {bullets.map((b, bi) => (
            <li key={bi} className="flex gap-2 text-sm">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />
              <span>{parseInline(b)}</span>
            </li>
          ))}
        </ul>
      )
      continue
    }

    // Numbered list item
    if (/^\d+\.\s/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s/, ''))
        i++
      }
      nodes.push(
        <ol key={`ol-${i}`} className="my-1.5 space-y-1 pl-4">
          {items.map((item, ii) => (
            <li key={ii} className="flex gap-2 text-sm">
              <span className="shrink-0 font-semibold text-blue-500">{ii + 1}.</span>
              <span>{parseInline(item)}</span>
            </li>
          ))}
        </ol>
      )
      continue
    }

    // Blank line — skip
    if (line.trim() === '') {
      if (nodes.length > 0) {
        nodes.push(<div key={`gap-${i}`} className="h-1.5" />)
      }
      i++
      continue
    }

    // Regular paragraph
    nodes.push(
      <p key={i} className="text-sm leading-relaxed">
        {parseInline(line)}
      </p>
    )
    i++
  }

  return <>{nodes}</>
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

  // ── PHASE 1: Personalization test (first-time only) ──────────────────────
  if (!data.assessment.completed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 px-4 py-12">
        <div className="w-full max-w-xl">
          <div className="mb-8 text-center">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 shadow-lg shadow-blue-200">
              <Sparkles className="h-7 w-7 text-white" />
            </span>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900">Personalization Test</h1>
            <p className="mt-2 text-sm text-slate-600">
              Answer a few quick questions so your AI tutor can build a plan tailored to your goals and weak areas.
            </p>
          </div>

          {actionError ? (
            <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {actionError}
            </div>
          ) : null}
          {actionSuccess ? (
            <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              {actionSuccess}
            </div>
          ) : null}

          <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-100">
            <div className="mb-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.11em] text-slate-500">Progress</p>
                <p className="text-xs font-semibold text-slate-600">{assessmentCurrent}/{assessmentTotal}</p>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-500"
                  style={{ width: `${assessmentProgressPercent}%` }}
                />
              </div>
            </div>

            <p className="text-base font-semibold text-slate-900">
              {currentQuestion?.prompt ?? 'Loading question...'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Share honest, concise answers — this shapes your entire study plan.
            </p>

            <form onSubmit={handleAssessmentSubmit} className="mt-5 space-y-3">
              <input
                value={assessmentInput}
                onChange={(event) => setAssessmentInput(event.target.value)}
                placeholder="Type your answer..."
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 focus:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                disabled={assessmentLoading}
                autoFocus
              />
              <Button
                type="submit"
                className="h-11 w-full whitespace-nowrap"
                disabled={assessmentLoading || !assessmentInput.trim()}
              >
                {assessmentLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {assessmentLoading ? 'Saving...' : 'Next'}
              </Button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  // ── PHASE 2: Assessment done — generate plan ─────────────────────────────
  if (!data.latestPlan) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-indigo-50 px-4 py-12">
        <div className="w-full max-w-xl text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-200">
            <CalendarClock className="h-7 w-7 text-white" />
          </span>
          <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900">You're all set!</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your personalization is complete. Generate your day-by-day study plan to unlock your AI tutor.
          </p>

          {actionError ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {actionError}
            </div>
          ) : null}
          {actionSuccess ? (
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              {actionSuccess}
            </div>
          ) : null}

          {data.profile?.target_band ? (
            <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-indigo-100 bg-white p-5 text-left shadow-lg shadow-indigo-50">
              <p className="text-xs font-semibold uppercase tracking-[0.11em] text-indigo-600">Your Profile</p>
              <p className="mt-2 text-sm text-slate-700">
                <span className="font-semibold">Target Band:</span> {data.profile.target_band}
              </p>
              {data.profile.current_estimated_band ? (
                <p className="mt-1 text-sm text-slate-700">
                  <span className="font-semibold">Current Level:</span> Band {data.profile.current_estimated_band}
                </p>
              ) : null}
              {(data.profile.main_weaknesses ?? []).length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {(data.profile.main_weaknesses ?? []).map((w) => (
                    <span key={w} className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">{w}</span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <Button
            className="mt-8 h-12 w-full max-w-sm whitespace-nowrap text-base"
            onClick={handleGeneratePlan}
            disabled={planLoading}
          >
            {planLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <CalendarClock className="h-5 w-5" />}
            {planLoading ? 'Generating your plan...' : 'Generate My Personalized Plan'}
          </Button>
        </div>
      </div>
    )
  }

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

      <main className="mx-auto grid w-full max-w-6xl gap-5 px-4 pt-4 sm:px-6">
        {/* ── Slim info bar ─────────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5">
          {/* Tokens */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Tokens</span>
            <span className="text-xs font-semibold text-slate-800">
              {data.tokens ? `${data.tokens.tokens_remaining}/${data.tokens.daily_token_limit}` : '--'}
            </span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-500 transition-all duration-500"
                style={{ width: `${tokenUsagePercent}%` }}
              />
            </div>
          </div>
          <span className="text-slate-200">|</span>
          {/* Plan */}
          <span className="text-xs text-slate-500">
            Plan: <span className="font-semibold text-slate-800">{data.subscription?.selected_days ?? '--'} days</span>
          </span>
          <span className="text-slate-200">|</span>
          {/* Expiry */}
          <span className="text-xs text-slate-500">
            Expires:{' '}
            <span className="font-semibold text-slate-800">
              {data.subscription?.expiry_date
                ? new Date(data.subscription.expiry_date).toLocaleDateString()
                : '--'}
            </span>
          </span>
          {data.latestPlan ? (
            <>
              <span className="text-slate-200">|</span>
              <span className="text-xs text-slate-500">
                Plan: <span className="font-semibold text-slate-800">{data.latestPlan.title}</span>
              </span>
            </>
          ) : null}
          {/* Workflow dots */}
          <div className="ml-auto flex items-center gap-1.5">
            {workflowSteps.map((step) => (
              <span
                key={step.key}
                title={`${step.label}: ${step.done ? 'Done' : step.active ? 'Active' : 'Upcoming'}`}
                className={`h-2 w-2 rounded-full ${
                  step.done ? 'bg-emerald-500' : step.active ? 'bg-blue-500' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
        </div>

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



            {/* ── Interactive Lesson Studio (full width) ─────────────────────────── */}
            <section className="surface-card rounded-3xl p-6">
              {/* Header row */}
              <div className="mb-3 flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-violet-600" />
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Interactive Lesson Studio</h2>
              </div>

              {/* Mode tabs */}
              <div className="mb-4 flex flex-wrap gap-2">
                {(Object.entries(CHAT_MODE_GUIDE) as [ChatMode, typeof CHAT_MODE_GUIDE[ChatMode]][]).map(([key, guide]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setChatMode(key)
                      if (key !== 'guided_lecture') {
                        setLastVoiceTranscript('')
                        if (isVoiceRecording) stopVoiceRecording()
                      }
                    }}
                    disabled={chatLoading || exhausted}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      chatMode === key
                        ? 'bg-violet-600 text-white shadow-sm'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:text-violet-700'
                    } disabled:opacity-40`}
                  >
                    <span>{guide.icon}</span>
                    {guide.label}
                  </button>
                ))}
              </div>

              {/* Mode context strip */}
              <div className="mb-4 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                <p className="text-xs text-slate-600">{selectedModeGuide.purpose}</p>
                <p className="mt-1 text-[11px] text-slate-400">{selectedModeGuide.tokenHint} · Output: {selectedModeGuide.expectedOutput}</p>
              </div>

              {/* Mode-specific quick action chips */}
              <div className="mb-4 flex flex-wrap gap-2">
                {selectedModeGuide.quickActions.map((action) => (
                  <Button
                    key={action.label}
                    variant="outline"
                    size="small"
                    className="h-8 whitespace-nowrap text-xs"
                    onClick={() => void handleTutorChat(action.prompt)}
                    disabled={chatLoading || exhausted}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>

              {/* Chat message area */}
              <div className="mb-4 min-h-56 space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                {lessonMessages.length === 0 ? (
                  <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-center">
                    <MessageSquare className="h-8 w-8 text-slate-300" />
                    <p className="text-sm font-medium text-slate-500">Your lesson conversation will appear here</p>
                    <p className="text-xs text-slate-400">Use a Quick Action above to begin, or type a message below.</p>
                  </div>
                ) : (
                  lessonMessages.map((message) => (
                    <div
                      key={message.id}
                      className={`max-w-[88%] rounded-2xl px-4 py-3 ${
                        message.role === 'assistant'
                          ? 'mr-auto border border-blue-100 bg-blue-50 text-blue-900'
                          : 'ml-auto border border-violet-100 bg-violet-50 text-slate-800'
                      }`}
                    >
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-widest opacity-50">
                        {message.role === 'assistant' ? 'AI Tutor' : 'You'}
                      </p>
                      {message.role === 'assistant'
                        ? formatMessage(message.content)
                        : <p className="text-sm leading-relaxed">{message.content}</p>
                      }
                    </div>
                  ))
                )}
              </div>

              {/* Voice transcript preview (shows only when a transcript is captured) */}
              {lastVoiceTranscript ? (
                <div className="mb-3 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5">
                  <AudioLines className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                  <p className="text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">Voice transcript: </span>
                    {lastVoiceTranscript}
                  </p>
                  <button
                    onClick={() => void handleTutorChat(lastVoiceTranscript)}
                    disabled={chatLoading || exhausted || voiceTranscribing}
                    className="ml-auto shrink-0 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    Send
                  </button>
                </div>
              ) : null}

              {/* Input bar — textarea + mic icon + send button */}
              <div className="rounded-2xl border border-slate-200 bg-white focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100">
                <textarea
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && canSendLessonReply) {
                      void handleTutorChat()
                    }
                  }}
                  rows={3}
                  placeholder={selectedModeGuide.placeholder}
                  className="w-full resize-none rounded-t-2xl bg-transparent px-4 pt-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  disabled={chatLoading || exhausted}
                />
                {/* Toolbar row */}
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2">
                  {/* Mic button — embedded in the input bar */}
                  {chatMode === 'guided_lecture' ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (isVoiceRecording) {
                          stopVoiceRecording()
                        } else {
                          void startVoiceRecording()
                        }
                      }}
                      disabled={chatLoading || exhausted || voiceTranscribing}
                      title={isVoiceRecording ? 'Stop recording' : 'Start voice recording'}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition ${
                        isVoiceRecording
                          ? 'bg-rose-100 text-rose-600 hover:bg-rose-200'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                      } disabled:opacity-40`}
                    >
                      {voiceTranscribing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : isVoiceRecording ? (
                        <Square className="h-4 w-4" />
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                    </button>
                  ) : (
                    <span />
                  )}

                  {/* Recording timer badge */}
                  {isVoiceRecording ? (
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                      ● {formatVoiceTime(voiceSeconds)}
                    </span>
                  ) : voiceTranscribing ? (
                    <span className="text-xs text-slate-500">Transcribing…</span>
                  ) : null}

                  {/* Send button */}
                  <Button
                    className="ml-auto h-8 whitespace-nowrap px-4 text-sm"
                    onClick={() => void handleTutorChat()}
                    disabled={!canSendLessonReply}
                  >
                    {chatLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    Send
                  </Button>
                </div>
              </div>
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

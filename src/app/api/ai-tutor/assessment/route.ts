import { NextResponse } from 'next/server'
import { consumeTutorTokens, TUTOR_TOKEN_COST } from '@/lib/aiTutor'
import {
  AI_TUTOR_ASSESSMENT_QUESTIONS,
  deriveUrgencyAndIntensity,
  estimateBandFromSubmissions,
  inferWeaknessesFromSubmissions,
} from '@/lib/aiTutorOpenRouter'
import {
  getTutorBaseContext,
  ineligibleResponse,
  mapTutorTokenExhaustedResponse,
  resolveTutorUsageForToday,
} from '@/app/api/ai-tutor/_utils'

type AssessmentRequestBody = {
  step?: number
  answer?: string
  assessmentDraft?: Record<string, unknown>
}

const parsePositiveNumber = (value: unknown) => {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return null
  if (numeric < 0) return null
  return Math.round(numeric)
}

const parseExamDate = (value: unknown) => {
  if (typeof value !== 'string' || !value.trim()) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().slice(0, 10)
}

const collectWeaknesses = (draft: Record<string, unknown>, inferredWeaknesses: string[]) => {
  const manualEntries = [
    draft.main_skill_struggle,
    draft.speaking_weakness,
    draft.writing_weakness,
  ]
    .map((value) => (typeof value === 'string' ? value.trim().toLowerCase() : ''))
    .filter(Boolean)

  return Array.from(new Set([...inferredWeaknesses, ...manualEntries])).slice(0, 8)
}

export async function POST(request: Request) {
  const contextResult = await getTutorBaseContext()
  if (!contextResult.ok) return contextResult.response

  const { context } = contextResult
  const { eligibility, supabase, user, profile, subscription } = context

  if (!eligibility.eligible || !eligibility.selectedDays) {
    return ineligibleResponse(eligibility)
  }

  const payload = (await request.json().catch(() => null)) as AssessmentRequestBody | null
  const step = Number.isInteger(payload?.step) ? Number(payload?.step) : 0
  const answer = typeof payload?.answer === 'string' ? payload.answer.trim() : ''
  const incomingDraft =
    payload?.assessmentDraft && typeof payload.assessmentDraft === 'object'
      ? payload.assessmentDraft
      : {}

  const safeStep = Math.max(0, Math.min(step, AI_TUTOR_ASSESSMENT_QUESTIONS.length - 1))
  const currentQuestion = AI_TUTOR_ASSESSMENT_QUESTIONS[safeStep]

  // First load without answer should not consume a token.
  if (!answer) {
    const usageResult = await resolveTutorUsageForToday(supabase, user.id, eligibility.selectedDays)
    if (!usageResult.ok) return usageResult.response

    return NextResponse.json({
      next_step: safeStep,
      next_question: currentQuestion,
      completed: false,
      assessment: incomingDraft,
      tokens: usageResult.usage,
    })
  }

  const tokenResult = await consumeTutorTokens(
    supabase,
    user.id,
    TUTOR_TOKEN_COST.assessment_turn,
    eligibility.selectedDays
  )
  if (!tokenResult.ok && tokenResult.error === 'INSUFFICIENT_TOKENS' && tokenResult.usage) {
    return mapTutorTokenExhaustedResponse(tokenResult.usage)
  }
  if (!tokenResult.ok) {
    return NextResponse.json({ error: 'Failed to consume tutor tokens.' }, { status: 500 })
  }

  const updatedDraft: Record<string, unknown> = {
    ...incomingDraft,
    [currentQuestion.key]: answer,
  }

  const [speakingResult, writingResult] = await Promise.all([
    supabase
      .from('speaking_submissions')
      .select('overall_band, fluency, pronunciation, vocabulary')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('writing_submissions')
      .select('overall_band, task_response, coherence_cohesion, grammar_accuracy, lexical_resource')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
  ])

  const speakingRows = speakingResult.data ?? []
  const writingRows = writingResult.data ?? []
  const estimatedBand = estimateBandFromSubmissions(speakingRows, writingRows)
  const inferredWeaknesses = inferWeaknessesFromSubmissions(speakingRows, writingRows)
  const weaknesses = collectWeaknesses(updatedDraft, inferredWeaknesses)
  const targetBand =
    (typeof updatedDraft.target_band === 'string' && updatedDraft.target_band.trim()) ||
    profile?.target_band ||
    null
  const examDate = parseExamDate(updatedDraft.exam_date)
  const dailyStudyTime = parsePositiveNumber(updatedDraft.daily_study_time)
  const preferredFocus =
    typeof updatedDraft.preferred_focus === 'string' ? updatedDraft.preferred_focus.trim() : null
  const { urgency, intensity } = deriveUrgencyAndIntensity(examDate, eligibility.selectedDays, dailyStudyTime)

  const nowIso = new Date().toISOString()
  const profileUpsertPayload = {
    user_id: user.id,
    target_band: targetBand,
    current_estimated_band: estimatedBand,
    exam_date: examDate,
    plan_days: eligibility.selectedDays,
    daily_study_time: dailyStudyTime,
    main_weaknesses: weaknesses,
    preferred_focus: preferredFocus,
    updated_at: nowIso,
    created_at: nowIso,
  }

  const { error: profileError } = await supabase
    .from('ai_tutor_profiles')
    .upsert(profileUpsertPayload, { onConflict: 'user_id' })
  if (profileError) {
    console.error('Failed upserting ai_tutor_profiles during assessment:', profileError)
    return NextResponse.json({ error: 'Failed to persist assessment profile.' }, { status: 500 })
  }

  const { error: sessionError } = await supabase.from('ai_tutor_sessions').insert({
    user_id: user.id,
    session_type: 'assessment_turn',
    prompt: currentQuestion.prompt,
    response: answer,
    token_cost: TUTOR_TOKEN_COST.assessment_turn,
  })
  if (sessionError) {
    console.error('Failed writing ai_tutor_sessions assessment log:', sessionError)
  }

  const nextStep = safeStep + 1
  const completed = nextStep >= AI_TUTOR_ASSESSMENT_QUESTIONS.length
  const nextQuestion = completed ? null : AI_TUTOR_ASSESSMENT_QUESTIONS[nextStep]
  const dayNumber = subscription?.purchase_date
    ? Math.min(
        eligibility.selectedDays,
        Math.max(
          1,
          Math.ceil(
            (Date.now() - new Date(subscription.purchase_date).getTime()) / (24 * 60 * 60 * 1000)
          )
        )
      )
    : 1

  return NextResponse.json({
    next_step: nextStep,
    next_question: nextQuestion,
    completed,
    assessment: {
      ...updatedDraft,
      target_band: targetBand,
      exam_date: examDate,
      daily_study_time: dailyStudyTime,
      preferred_focus: preferredFocus,
      current_estimated_band: estimatedBand,
      main_weaknesses: weaknesses,
      urgency_level: urgency,
      recommended_intensity: intensity,
      plan_days: eligibility.selectedDays,
      current_day_number: dayNumber,
    },
    tokens: tokenResult.usage,
  })
}


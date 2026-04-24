import { NextResponse } from 'next/server'
import { consumeTutorTokens, TUTOR_TOKEN_COST } from '@/lib/aiTutor'
import {
  deriveUrgencyAndIntensity,
  estimateBandFromSubmissions,
  generateTutorPlan,
  inferWeaknessesFromSubmissions,
  summarizeRecentPerformance,
} from '@/lib/aiTutorOpenRouter'
import {
  getLatestTutorPlan,
  getTutorBaseContext,
  getTutorProfileRow,
  ineligibleResponse,
  mapTutorTokenExhaustedResponse,
} from '@/app/api/ai-tutor/_utils'

type PlanGenerateBody = {
  forceRegenerate?: boolean
}

const toNumberOrNull = (value: unknown) => {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return null
  return numeric
}

const toStringOrNull = (value: unknown) =>
  typeof value === 'string' && value.trim() ? value.trim() : null

const toWeaknessArray = (value: unknown) =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean)
    : []

export async function POST(request: Request) {
  const contextResult = await getTutorBaseContext()
  if (!contextResult.ok) return contextResult.response

  const { context } = contextResult
  const { eligibility, supabase, user, profile } = context

  if (!eligibility.eligible || !eligibility.selectedDays) {
    return ineligibleResponse(eligibility)
  }

  const body = (await request.json().catch(() => null)) as PlanGenerateBody | null
  const forceRegenerate = Boolean(body?.forceRegenerate)

  const existingPlan = await getLatestTutorPlan(supabase, user.id)
  if (existingPlan && !forceRegenerate) {
    return NextResponse.json({
      generated: false,
      plan: existingPlan,
      message: 'Returning existing personalized plan. Use forceRegenerate to regenerate.',
    })
  }

  const tokenResult = await consumeTutorTokens(
    supabase,
    user.id,
    TUTOR_TOKEN_COST.generate_plan,
    eligibility.selectedDays
  )
  if (!tokenResult.ok && tokenResult.error === 'INSUFFICIENT_TOKENS' && tokenResult.usage) {
    return mapTutorTokenExhaustedResponse(tokenResult.usage)
  }
  if (!tokenResult.ok) {
    return NextResponse.json({ error: 'Failed to consume tutor tokens.' }, { status: 500 })
  }

  const [profileRow, speakingResult, writingResult] = await Promise.all([
    getTutorProfileRow(supabase, user.id),
    supabase
      .from('speaking_submissions')
      .select('overall_band, fluency, pronunciation, grammar, vocabulary, feedback, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('writing_submissions')
      .select('overall_band, task_response, coherence_cohesion, grammar_accuracy, lexical_resource, feedback, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(8),
  ])

  const speakingRows = speakingResult.data ?? []
  const writingRows = writingResult.data ?? []
  const inferredWeaknesses = inferWeaknessesFromSubmissions(speakingRows, writingRows)
  const profileWeaknesses = toWeaknessArray(profileRow?.main_weaknesses)
  const weaknesses = Array.from(new Set([...profileWeaknesses, ...inferredWeaknesses])).slice(0, 8)
  const estimatedBand = toNumberOrNull(profileRow?.current_estimated_band) ?? estimateBandFromSubmissions(speakingRows, writingRows)

  const targetBand = toStringOrNull(profileRow?.target_band) ?? profile?.target_band ?? null
  const examDate = toStringOrNull(profileRow?.exam_date)
  const dailyStudyTime = toNumberOrNull(profileRow?.daily_study_time)
  const preferredFocus = toStringOrNull(profileRow?.preferred_focus)
  const { urgency, intensity } = deriveUrgencyAndIntensity(examDate, eligibility.selectedDays, dailyStudyTime)
  const { speakingSummary, writingSummary } = summarizeRecentPerformance(speakingRows, writingRows)

  const generatedPlan = await generateTutorPlan({
    planDays: eligibility.selectedDays,
    targetBand,
    currentEstimatedBand: estimatedBand,
    examDate,
    dailyStudyTime,
    preferredFocus,
    weaknesses,
    recentSpeakingSummary: speakingSummary,
    recentWritingSummary: writingSummary,
  })

  const nowIso = new Date().toISOString()
  const finalPlan = {
    ...generatedPlan,
    urgency_level: generatedPlan.urgency_level || urgency,
    recommended_intensity: generatedPlan.recommended_intensity || intensity,
    current_estimated_band: generatedPlan.current_estimated_band ?? estimatedBand,
    target_band: generatedPlan.target_band ?? targetBand,
    progress: generatedPlan.progress ?? {},
  }

  const { data: insertedPlan, error: planInsertError } = await supabase
    .from('ai_tutor_plans')
    .insert({
      user_id: user.id,
      title: finalPlan.title,
      plan_days: eligibility.selectedDays,
      plan_json: finalPlan,
      created_at: nowIso,
    })
    .select('id, title, plan_days, plan_json, created_at')
    .single()

  if (planInsertError || !insertedPlan) {
    console.error('Failed inserting AI tutor plan:', planInsertError)
    return NextResponse.json({ error: 'Failed to save generated tutor plan.' }, { status: 500 })
  }

  const { error: profileUpsertError } = await supabase
    .from('ai_tutor_profiles')
    .upsert(
      {
        user_id: user.id,
        target_band: targetBand,
        current_estimated_band: finalPlan.current_estimated_band,
        exam_date: examDate,
        plan_days: eligibility.selectedDays,
        daily_study_time: dailyStudyTime,
        main_weaknesses: weaknesses,
        preferred_focus: preferredFocus,
        created_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'user_id' }
    )

  if (profileUpsertError) {
    console.error('Failed updating ai_tutor_profiles during plan generation:', profileUpsertError)
  }

  const { error: sessionError } = await supabase.from('ai_tutor_sessions').insert({
    user_id: user.id,
    session_type: 'generate_plan',
    prompt: `Generated AI Tutor plan for ${eligibility.selectedDays} days`,
    response: JSON.stringify({
      title: finalPlan.title,
      priority_areas: finalPlan.priority_areas,
      urgency_level: finalPlan.urgency_level,
      recommended_intensity: finalPlan.recommended_intensity,
    }),
    token_cost: TUTOR_TOKEN_COST.generate_plan,
    created_at: nowIso,
  })
  if (sessionError) {
    console.error('Failed writing AI tutor plan session log:', sessionError)
  }

  return NextResponse.json({
    generated: true,
    plan: insertedPlan,
    tokens: tokenResult.usage,
  })
}


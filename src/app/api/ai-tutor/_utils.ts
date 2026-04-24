import { NextResponse } from 'next/server'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { getServerSupabase } from '@/lib/adminGuard'
import {
  getActiveTutorSubscription,
  getCurrentTutorDayNumber,
  getOrCreateTutorDailyUsage,
  getTutorEligibility,
  getUtcDateKey,
  TutorDailyUsageRow,
  TutorEligibilityResult,
  TutorSubscriptionRecord,
} from '@/lib/aiTutor'
import { TutorPlanJson } from '@/lib/aiTutorOpenRouter'

type BaseTutorContext = {
  supabase: SupabaseClient
  user: User
  profile: { target_band?: string | null } | null
  subscription: TutorSubscriptionRecord | null
  eligibility: TutorEligibilityResult
}

type TutorContextResult =
  | {
      ok: true
      context: BaseTutorContext
    }
  | {
      ok: false
      response: NextResponse
    }

export const unauthorizedResponse = () =>
  NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

export const ineligibleResponse = (eligibility: TutorEligibilityResult) =>
  NextResponse.json(
    {
      error: 'AI Tutor is available on 7+ day plans.',
      code: 'AI_TUTOR_LOCKED',
      eligibility,
      message: 'Unlock AI Tutor with a 7+ day plan',
    },
    { status: 403 }
  )

export const getTutorBaseContext = async (): Promise<TutorContextResult> => {
  const supabase = await getServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { ok: false, response: unauthorizedResponse() }

  const [{ data: profile }, activeSubResult] = await Promise.all([
    supabase.from('profiles').select('target_band').eq('id', user.id).maybeSingle(),
    getActiveTutorSubscription(supabase, user.id),
  ])

  if (activeSubResult.error) {
    console.error('Failed loading active subscription for AI Tutor:', activeSubResult.error)
    return {
      ok: false,
      response: NextResponse.json({ error: 'Failed to resolve subscription state.' }, { status: 500 }),
    }
  }

  const eligibility = getTutorEligibility(activeSubResult.data)
  return {
    ok: true,
    context: {
      supabase,
      user,
      profile: (profile as { target_band?: string | null } | null) ?? null,
      subscription: activeSubResult.data,
      eligibility,
    },
  }
}

export const resolveTutorUsageForToday = async (
  supabase: SupabaseClient,
  userId: string,
  selectedDays: number
) => {
  const usage = await getOrCreateTutorDailyUsage(supabase, userId, selectedDays, getUtcDateKey())
  if (!usage.ok) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: 'Failed to resolve tutor token usage.' }, { status: 500 }),
    }
  }

  return { ok: true as const, usage: usage.usage }
}

export const getLatestTutorPlan = async (supabase: SupabaseClient, userId: string) => {
  const { data, error } = await supabase
    .from('ai_tutor_plans')
    .select('id, title, plan_days, plan_json, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error('Failed loading latest AI Tutor plan:', error)
    return null
  }
  return data as { id: string; title: string; plan_days: number; plan_json: TutorPlanJson; created_at: string } | null
}

export const getTutorProfileRow = async (supabase: SupabaseClient, userId: string) => {
  const { data, error } = await supabase
    .from('ai_tutor_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    console.error('Failed loading AI Tutor profile:', error)
    return null
  }
  return data as Record<string, unknown> | null
}

export const getTodayPlanSlice = (
  plan: TutorPlanJson | null,
  subscription: TutorSubscriptionRecord | null
) => {
  if (!plan || !Array.isArray(plan.daily_plan) || plan.daily_plan.length === 0) return null
  const dayNumber = getCurrentTutorDayNumber(subscription?.purchase_date, subscription?.selected_days)
  const dayPlan = plan.daily_plan.find((item) => item.day === dayNumber) ?? plan.daily_plan[0]
  return { dayNumber, dayPlan }
}

export const buildProgressSnapshot = (plan: TutorPlanJson | null) => {
  if (!plan || !Array.isArray(plan.daily_plan)) {
    return { completedTasks: 0, totalTasks: 0, percentComplete: 0 }
  }

  const totalTasks = plan.daily_plan.reduce(
    (total, day) => total + day.speaking_tasks.length + day.writing_tasks.length,
    0
  )

  const completedTaskIds = Object.values(plan.progress || {}).flatMap((value) =>
    Array.isArray(value?.completed_task_ids) ? value.completed_task_ids : []
  )
  const completedTasks = completedTaskIds.length
  const percentComplete = totalTasks > 0 ? Math.min(Math.round((completedTasks / totalTasks) * 100), 100) : 0

  return { completedTasks, totalTasks, percentComplete }
}

export const normalizeTutorPlanJson = (planJson: unknown): TutorPlanJson | null => {
  if (!planJson || typeof planJson !== 'object') return null
  return planJson as TutorPlanJson
}

export const mapTutorTokenExhaustedResponse = (usage: TutorDailyUsageRow) =>
  NextResponse.json(
    {
      error: 'Insufficient tutor tokens for today.',
      code: 'TUTOR_TOKENS_EXHAUSTED',
      usage,
      message: "You've used your tutor tokens for today. Come back tomorrow for your next guided session.",
    },
    { status: 429 }
  )

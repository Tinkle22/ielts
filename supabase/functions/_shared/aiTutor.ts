import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'
import { openRouterChatRaw, parseAiJson } from './openrouter.ts'

export type TutorEligibilityReason =
  | 'ELIGIBLE'
  | 'NO_ACTIVE_PLAN'
  | 'PLAN_TOO_SHORT'
  | 'EXPIRED'
  | 'MISSING_DAY_PLAN'

export type TutorSubscriptionRecord = {
  id?: string
  status?: string | null
  selected_days?: number | null
  purchase_date?: string | null
  expiry_date?: string | null
  end_date?: string | null
}

export type TutorEligibilityResult = {
  eligible: boolean
  reason: TutorEligibilityReason
  selectedDays: number | null
  expiryDate: string | null
}

export type TutorDailyUsageRow = {
  user_id: string
  date: string
  daily_token_limit: number
  tokens_used: number
  tokens_remaining: number
}

export type TutorTaskItem = { id: string; title: string }
export type TutorPlanDay = {
  day: number
  focus: string
  speaking_tasks: TutorTaskItem[]
  writing_tasks: TutorTaskItem[]
  checkpoint: string
  mini_tip: string
  encouragement: string
}
export type TutorPlanJson = {
  title: string
  summary: string
  priority_areas: string[]
  current_estimated_band: number | null
  target_band: string | null
  urgency_level: 'low' | 'medium' | 'high'
  recommended_intensity: 'light' | 'balanced' | 'intensive'
  daily_plan: TutorPlanDay[]
  progress: Record<string, { completed_task_ids: string[] }>
}

export const TUTOR_TOKEN_COST = {
  assessment_turn: 0,
  generate_plan: 3,
  follow_up: 1,
  explain_weakness: 1,
  revise_today_tasks: 1,
  guided_lecture: 1,
} as const

export const AI_TUTOR_ASSESSMENT_QUESTIONS = [
  { key: 'target_band', prompt: 'What IELTS band are you aiming for?' },
  { key: 'exam_date', prompt: 'When is your IELTS exam date?' },
  { key: 'main_skill_struggle', prompt: 'Which area do you struggle with most: Speaking, Writing, or both?' },
  {
    key: 'speaking_weakness',
    prompt:
      'What is hardest for you in Speaking right now: fluency, vocabulary, pronunciation, confidence, or extending answers?',
  },
  {
    key: 'writing_weakness',
    prompt:
      'What is hardest for you in Writing right now: grammar, coherence, ideas, vocabulary, or task response?',
  },
  { key: 'daily_study_time', prompt: 'How much time can you study each day (in minutes)?' },
  { key: 'taken_ielts_before', prompt: 'Have you taken IELTS before?' },
  { key: 'preferred_focus', prompt: 'Do you want a balanced plan, or to focus on your weakest skill first?' },
] as const

export const getTutorDailyLimit = (selectedDays: number) => {
  if (selectedDays >= 30) return 36
  if (selectedDays >= 14) return 28
  return 20
}

export const getUtcDateKey = (date = new Date()) => {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const parseIsoDate = (value?: string | null) => {
  if (!value) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

export const getTutorEligibility = (
  subscription: TutorSubscriptionRecord | null | undefined,
  now = new Date(),
): TutorEligibilityResult => {
  if (!subscription) {
    return { eligible: false, reason: 'NO_ACTIVE_PLAN', selectedDays: null, expiryDate: null }
  }
  const selectedDays =
    typeof subscription.selected_days === 'number' && Number.isInteger(subscription.selected_days)
      ? subscription.selected_days
      : null
  if (!selectedDays) {
    return {
      eligible: false,
      reason: 'MISSING_DAY_PLAN',
      selectedDays: null,
      expiryDate: subscription.expiry_date ?? subscription.end_date ?? null,
    }
  }
  if (selectedDays < 7) {
    return {
      eligible: false,
      reason: 'PLAN_TOO_SHORT',
      selectedDays,
      expiryDate: subscription.expiry_date ?? subscription.end_date ?? null,
    }
  }
  const expiry = parseIsoDate(subscription.expiry_date ?? subscription.end_date)
  if (!expiry || expiry.getTime() <= now.getTime() || subscription.status !== 'active') {
    return {
      eligible: false,
      reason: 'EXPIRED',
      selectedDays,
      expiryDate: subscription.expiry_date ?? subscription.end_date ?? null,
    }
  }
  return { eligible: true, reason: 'ELIGIBLE', selectedDays, expiryDate: expiry.toISOString() }
}

export async function getActiveTutorSubscription(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('id, status, selected_days, purchase_date, expiry_date, end_date')
    .eq('user_id', userId)
    .eq('status', 'active')
    .gt('end_date', new Date().toISOString())
    .order('end_date', { ascending: false })
    .limit(1)
    .maybeSingle()
  return { data: (data as TutorSubscriptionRecord | null) ?? null, error }
}

export const getCurrentTutorDayNumber = (
  purchaseDateIso: string | null | undefined,
  planDays: number | null | undefined,
  now = new Date(),
) => {
  if (!planDays || planDays < 1) return 1
  const purchaseDate = parseIsoDate(purchaseDateIso)
  if (!purchaseDate) return 1
  const purchaseUtcStart = Date.UTC(
    purchaseDate.getUTCFullYear(),
    purchaseDate.getUTCMonth(),
    purchaseDate.getUTCDate(),
  )
  const nowUtcStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const diffDays = Math.floor((nowUtcStart - purchaseUtcStart) / (24 * 60 * 60 * 1000))
  return Math.min(Math.max(diffDays + 1, 1), planDays)
}

export async function getOrCreateTutorDailyUsage(
  supabase: SupabaseClient,
  userId: string,
  selectedDays: number,
  dateKey = getUtcDateKey(),
) {
  const dailyTokenLimit = getTutorDailyLimit(selectedDays)
  const { data: existing } = await supabase
    .from('ai_tutor_daily_usage')
    .select('*')
    .eq('user_id', userId)
    .eq('date', dateKey)
    .maybeSingle()

  if (existing) {
    const usage: TutorDailyUsageRow = {
      user_id: userId,
      date: dateKey,
      daily_token_limit: Number(existing.daily_token_limit ?? dailyTokenLimit),
      tokens_used: Number(existing.tokens_used ?? 0),
      tokens_remaining: Number(
        existing.tokens_remaining ?? dailyTokenLimit - Number(existing.tokens_used ?? 0),
      ),
    }
    return { ok: true as const, usage }
  }

  const insertRow = {
    user_id: userId,
    date: dateKey,
    daily_token_limit: dailyTokenLimit,
    tokens_used: 0,
    tokens_remaining: dailyTokenLimit,
  }
  const { data, error } = await supabase.from('ai_tutor_daily_usage').insert(insertRow).select().single()
  if (error || !data) return { ok: false as const, usage: null }
  return {
    ok: true as const,
    usage: {
      user_id: userId,
      date: dateKey,
      daily_token_limit: dailyTokenLimit,
      tokens_used: 0,
      tokens_remaining: dailyTokenLimit,
    },
  }
}

export async function consumeTutorTokens(
  supabase: SupabaseClient,
  userId: string,
  selectedDays: number,
  amount: number,
) {
  const usageResult = await getOrCreateTutorDailyUsage(supabase, userId, selectedDays)
  if (!usageResult.ok || !usageResult.usage) {
    return { ok: false as const, error: 'USAGE_ROW_CREATE_FAILED' as const, usage: null, consumed: 0 }
  }
  const usage = usageResult.usage
  if (usage.tokens_remaining < amount) {
    return { ok: false as const, error: 'INSUFFICIENT_TOKENS' as const, usage, consumed: 0 }
  }

  const nextUsed = usage.tokens_used + amount
  const nextRemaining = Math.max(usage.daily_token_limit - nextUsed, 0)
  const { data, error } = await supabase
    .from('ai_tutor_daily_usage')
    .update({ tokens_used: nextUsed, tokens_remaining: nextRemaining })
    .eq('user_id', userId)
    .eq('date', usage.date)
    .select()
    .single()

  if (error || !data) {
    return { ok: false as const, error: 'USAGE_ROW_UPDATE_FAILED' as const, usage, consumed: 0 }
  }

  return {
    ok: true as const,
    usage: {
      user_id: userId,
      date: usage.date,
      daily_token_limit: Number(data.daily_token_limit),
      tokens_used: Number(data.tokens_used),
      tokens_remaining: Number(data.tokens_remaining),
    },
    consumed: amount,
  }
}

export function normalizeTutorPlanJson(value: unknown): TutorPlanJson | null {
  if (!value || typeof value !== 'object') return null
  const plan = value as TutorPlanJson
  if (!Array.isArray(plan.daily_plan)) return null
  return {
    ...plan,
    progress: plan.progress && typeof plan.progress === 'object' ? plan.progress : {},
  }
}

export async function generateTutorPlan(input: {
  planDays: number
  targetBand: string | null
  currentEstimatedBand: number | null
  examDate: string | null
  dailyStudyTime: number | null
  preferredFocus: string | null
  weaknesses: string[]
}): Promise<TutorPlanJson> {
  const system = `You are an IELTS study planner. Return ONLY valid JSON for a ${input.planDays}-day plan.`
  const user = `Create a ${input.planDays}-day IELTS Speaking+Writing plan.
Target band: ${input.targetBand}
Estimated band: ${input.currentEstimatedBand}
Exam date: ${input.examDate}
Daily study minutes: ${input.dailyStudyTime}
Preferred focus: ${input.preferredFocus}
Weaknesses: ${input.weaknesses.join(', ')}

JSON schema:
{
  "title": string,
  "summary": string,
  "priority_areas": string[],
  "current_estimated_band": number|null,
  "target_band": string|null,
  "urgency_level": "low"|"medium"|"high",
  "recommended_intensity": "light"|"balanced"|"intensive",
  "daily_plan": [{
    "day": number,
    "focus": string,
    "speaking_tasks": [{"id": string, "title": string}],
    "writing_tasks": [{"id": string, "title": string}],
    "checkpoint": string,
    "mini_tip": string,
    "encouragement": string
  }],
  "progress": {}
}`

  const content = await openRouterChatRaw(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    0.4,
    true,
  )
  const parsed = parseAiJson(content) as TutorPlanJson
  if (!Array.isArray(parsed.daily_plan)) throw new Error('Invalid plan JSON')
  parsed.progress = parsed.progress || {}
  return parsed
}

export async function generateTutorChatReply(input: {
  mode: string
  message: string
  targetBand: string | null
  weaknesses: string[]
  contextSummary?: string | null
}): Promise<string> {
  const system = `You are a supportive IELTS AI tutor. Mode=${input.mode}. Be concise and actionable.`
  const user = `Target band: ${input.targetBand}
Weaknesses: ${input.weaknesses.join(', ')}
Context: ${input.contextSummary ?? 'none'}
Student message: ${input.message}`
  const content = await openRouterChatRaw(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    0.5,
    false,
  )
  return content.trim() || 'Keep practicing with clear structure and specific examples.'
}

import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'

export type SubscriptionPlan = 'free' | 'standard' | 'premium' | 'oneoff'

export interface UsageLimits {
  speaking_weekly: number
  writing_weekly: number
  speaking_daily: number
  writing_daily: number
}

export const PLAN_LIMITS: Record<SubscriptionPlan, UsageLimits> = {
  free: {
    speaking_weekly: 2,
    writing_weekly: 3,
    speaking_daily: 1,
    writing_daily: 1,
  },
  standard: {
    speaking_weekly: 70,
    writing_weekly: 70,
    speaking_daily: 10,
    writing_daily: 10,
  },
  premium: {
    speaking_weekly: 105,
    writing_weekly: 105,
    speaking_daily: 15,
    writing_daily: 15,
  },
  oneoff: {
    speaking_weekly: 105,
    writing_weekly: 105,
    speaking_daily: 15,
    writing_daily: 15,
  },
}

export async function checkLimits(supabase: SupabaseClient, userId: string, type: 'speaking' | 'writing') {
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('plan_id, status, end_date')
    .eq('user_id', userId)
    .eq('status', 'active')
    .gt('end_date', new Date().toISOString())
    .order('end_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  const planId = ((sub?.plan_id as SubscriptionPlan) || 'free') as SubscriptionPlan
  const limits = PLAN_LIMITS[planId] ?? PLAN_LIMITS.free

  const now = new Date()
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
  const day = now.getDay()
  const diff = now.getDate() - day + (day === 0 ? -6 : 1)
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), diff).toISOString()

  const table = type === 'speaking' ? 'speaking_submissions' : 'writing_submissions'

  const { count: dCount } = await supabase
    .from(table)
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', startOfDay)

  const { count: wCount } = await supabase
    .from(table)
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', startOfWeek)

  const dailyCount = dCount || 0
  const weeklyCount = wCount || 0
  const dailyLimit = type === 'speaking' ? limits.speaking_daily : limits.writing_daily
  const weeklyLimit = type === 'speaking' ? limits.speaking_weekly : limits.writing_weekly
  const allowed = dailyCount < dailyLimit && weeklyCount < weeklyLimit

  return {
    allowed,
    planId,
    usage: {
      daily: dailyCount,
      weekly: weeklyCount,
      dailyLimit,
      weeklyLimit,
    },
  }
}

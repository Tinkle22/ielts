
import { createClient } from '@/lib/supabaseClient'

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
    speaking_daily: 1, // Implicit limit to prevent abuse
    writing_daily: 1
  },
  standard: {
    speaking_weekly: 70, // 10 * 7
    writing_weekly: 70,
    speaking_daily: 10,
    writing_daily: 10
  },
  premium: {
    speaking_weekly: 1000,
    writing_weekly: 1000,
    speaking_daily: 1000,
    writing_daily: 1000
  },
  oneoff: {
    speaking_weekly: 1000,
    writing_weekly: 1000,
    speaking_daily: 1000,
    writing_daily: 1000
  }
}

export async function checkSubscriptionLimits(userId: string, type: 'speaking' | 'writing') {
  const supabase = createClient()
  
  // 1. Get active subscription
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('plan_id, status, end_date')
    .eq('user_id', userId)
    .eq('status', 'active')
    .gt('end_date', new Date().toISOString())
    .order('end_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  const planId = (sub?.plan_id as SubscriptionPlan) || 'free'
  const limits = PLAN_LIMITS[planId]

  // 2. Count usage
  const now = new Date()
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
  
  // Start of week (Monday)
  const day = now.getDay()
  const diff = now.getDate() - day + (day === 0 ? -6 : 1) // adjust when day is sunday
  const startOfWeek = new Date(now.setDate(diff)).toISOString()

  let dailyCount = 0
  let weeklyCount = 0

  const table = type === 'speaking' ? 'speaking_submissions' : 'writing_submissions'
  
  // Check daily
  const { count: dCount } = await supabase
    .from(table)
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', startOfDay)

  dailyCount = dCount || 0

  // Check weekly
  const { count: wCount } = await supabase
    .from(table)
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', startOfWeek)

  weeklyCount = wCount || 0

  // 3. Compare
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
      weeklyLimit
    }
  }
}

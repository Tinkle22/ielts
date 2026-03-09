
import { createClient } from '@/lib/supabaseClient'
import { PLAN_LIMITS, SubscriptionPlan } from './subscriptionLimits'

export async function checkLimits(userId: string, type: 'speaking' | 'writing') {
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

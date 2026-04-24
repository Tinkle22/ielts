import type { SupabaseClient } from '@supabase/supabase-js'

export type TutorEligibilityReason =
  | 'ELIGIBLE'
  | 'NO_ACTIVE_PLAN'
  | 'PLAN_TOO_SHORT'
  | 'EXPIRED'
  | 'MISSING_DAY_PLAN'

export type TutorTokenAction =
  | 'assessment_turn'
  | 'generate_plan'
  | 'follow_up'
  | 'explain_weakness'
  | 'revise_today_tasks'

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

export type ConsumeTutorTokensResult =
  | {
      ok: true
      usage: TutorDailyUsageRow
      consumed: number
    }
  | {
      ok: false
      error: 'INSUFFICIENT_TOKENS' | 'USAGE_ROW_CREATE_FAILED' | 'USAGE_ROW_UPDATE_FAILED'
      usage: TutorDailyUsageRow | null
      consumed: number
    }

export const TUTOR_TOKEN_COST: Record<TutorTokenAction, number> = {
  assessment_turn: 0,
  generate_plan: 3,
  follow_up: 1,
  explain_weakness: 1,
  revise_today_tasks: 1,
}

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

export const rebalanceTutorUsageToDailyLimit = (
  usage: TutorDailyUsageRow,
  dailyTokenLimit: number
) => {
  const normalizedTokensUsed = Math.max(Number(usage.tokens_used) || 0, 0)
  const normalizedTokensRemaining = Math.max(dailyTokenLimit - normalizedTokensUsed, 0)

  const normalizedUsage: TutorDailyUsageRow = {
    ...usage,
    daily_token_limit: dailyTokenLimit,
    tokens_used: normalizedTokensUsed,
    tokens_remaining: normalizedTokensRemaining,
  }

  const changed =
    normalizedUsage.daily_token_limit !== usage.daily_token_limit ||
    normalizedUsage.tokens_used !== usage.tokens_used ||
    normalizedUsage.tokens_remaining !== usage.tokens_remaining

  return { usage: normalizedUsage, changed }
}

const parseIsoDate = (value?: string | null) => {
  if (!value) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

export const getTutorEligibility = (
  subscription: TutorSubscriptionRecord | null | undefined,
  now = new Date()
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

  return {
    eligible: true,
    reason: 'ELIGIBLE',
    selectedDays,
    expiryDate: expiry.toISOString(),
  }
}

export const getActiveTutorSubscription = async (supabase: SupabaseClient, userId: string) => {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('id, status, selected_days, purchase_date, expiry_date, end_date')
    .eq('user_id', userId)
    .eq('status', 'active')
    .gt('end_date', new Date().toISOString())
    .order('end_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  return {
    data: (data as TutorSubscriptionRecord | null) ?? null,
    error,
  }
}

export const getCurrentTutorDayNumber = (
  purchaseDateIso: string | null | undefined,
  planDays: number | null | undefined,
  now = new Date()
) => {
  if (!planDays || planDays < 1) return 1
  const purchaseDate = parseIsoDate(purchaseDateIso)
  if (!purchaseDate) return 1

  const purchaseUtcStart = Date.UTC(
    purchaseDate.getUTCFullYear(),
    purchaseDate.getUTCMonth(),
    purchaseDate.getUTCDate()
  )
  const nowUtcStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const diffDays = Math.floor((nowUtcStart - purchaseUtcStart) / (24 * 60 * 60 * 1000))
  return Math.min(Math.max(diffDays + 1, 1), planDays)
}

const toUsageRow = (
  userId: string,
  dateKey: string,
  dailyTokenLimit: number,
  row?: Partial<TutorDailyUsageRow> | null
): TutorDailyUsageRow => ({
  user_id: userId,
  date: dateKey,
  daily_token_limit: Number(row?.daily_token_limit ?? dailyTokenLimit),
  tokens_used: Number(row?.tokens_used ?? 0),
  tokens_remaining: Number(row?.tokens_remaining ?? dailyTokenLimit),
})

export const getOrCreateTutorDailyUsage = async (
  supabase: SupabaseClient,
  userId: string,
  selectedDays: number,
  dateKey = getUtcDateKey()
) => {
  const dailyTokenLimit = getTutorDailyLimit(selectedDays)

  const { data, error } = await supabase
    .from('ai_tutor_daily_usage')
    .select('user_id, date, daily_token_limit, tokens_used, tokens_remaining')
    .eq('user_id', userId)
    .eq('date', dateKey)
    .maybeSingle()

  if (!error && data) {
    const existingUsage = toUsageRow(userId, dateKey, dailyTokenLimit, data as Partial<TutorDailyUsageRow>)
    const rebalancedUsage = rebalanceTutorUsageToDailyLimit(existingUsage, dailyTokenLimit)

    if (!rebalancedUsage.changed) {
      return {
        ok: true as const,
        usage: existingUsage,
      }
    }

    const { data: syncedUsage, error: syncError } = await supabase
      .from('ai_tutor_daily_usage')
      .update({
        daily_token_limit: rebalancedUsage.usage.daily_token_limit,
        tokens_used: rebalancedUsage.usage.tokens_used,
        tokens_remaining: rebalancedUsage.usage.tokens_remaining,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('date', dateKey)
      .select('user_id, date, daily_token_limit, tokens_used, tokens_remaining')
      .single()

    if (!syncError && syncedUsage) {
      return {
        ok: true as const,
        usage: toUsageRow(
          userId,
          dateKey,
          dailyTokenLimit,
          syncedUsage as Partial<TutorDailyUsageRow>
        ),
      }
    }

    console.warn('Failed to sync AI Tutor daily usage to current token limit policy:', syncError)

    return {
      ok: true as const,
      usage: rebalancedUsage.usage,
    }
  }

  const newUsage: TutorDailyUsageRow = {
    user_id: userId,
    date: dateKey,
    daily_token_limit: dailyTokenLimit,
    tokens_used: 0,
    tokens_remaining: dailyTokenLimit,
  }

  const { data: inserted, error: insertError } = await supabase
    .from('ai_tutor_daily_usage')
    .insert(newUsage)
    .select('user_id, date, daily_token_limit, tokens_used, tokens_remaining')
    .single()

  if (insertError) {
    // Handle race where another request created the row after our initial select.
    const { data: existing, error: existingError } = await supabase
      .from('ai_tutor_daily_usage')
      .select('user_id, date, daily_token_limit, tokens_used, tokens_remaining')
      .eq('user_id', userId)
      .eq('date', dateKey)
      .maybeSingle()

    if (!existingError && existing) {
      const existingUsage = toUsageRow(
        userId,
        dateKey,
        dailyTokenLimit,
        existing as Partial<TutorDailyUsageRow>
      )
      const rebalancedUsage = rebalanceTutorUsageToDailyLimit(existingUsage, dailyTokenLimit)

      if (rebalancedUsage.changed) {
        const { data: syncedUsage, error: syncError } = await supabase
          .from('ai_tutor_daily_usage')
          .update({
            daily_token_limit: rebalancedUsage.usage.daily_token_limit,
            tokens_used: rebalancedUsage.usage.tokens_used,
            tokens_remaining: rebalancedUsage.usage.tokens_remaining,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', userId)
          .eq('date', dateKey)
          .select('user_id, date, daily_token_limit, tokens_used, tokens_remaining')
          .single()

        if (!syncError && syncedUsage) {
          return {
            ok: true as const,
            usage: toUsageRow(
              userId,
              dateKey,
              dailyTokenLimit,
              syncedUsage as Partial<TutorDailyUsageRow>
            ),
          }
        }
      }

      return {
        ok: true as const,
        usage: rebalancedUsage.usage,
      }
    }

    return { ok: false as const, usage: newUsage, error: 'USAGE_ROW_CREATE_FAILED' as const }
  }

  if (!inserted) {
    return { ok: false as const, usage: newUsage, error: 'USAGE_ROW_CREATE_FAILED' as const }
  }

  return {
    ok: true as const,
    usage: toUsageRow(userId, dateKey, dailyTokenLimit, inserted as Partial<TutorDailyUsageRow>),
  }
}

export const consumeTutorTokens = async (
  supabase: SupabaseClient,
  userId: string,
  cost: number,
  selectedDays: number,
  dateKey = getUtcDateKey()
): Promise<ConsumeTutorTokensResult> => {
  const usageResult = await getOrCreateTutorDailyUsage(supabase, userId, selectedDays, dateKey)
  if (!usageResult.ok) {
    return {
      ok: false,
      error: usageResult.error,
      usage: usageResult.usage,
      consumed: 0,
    }
  }

  const usage = usageResult.usage
  if (cost <= 0) {
    return { ok: true, usage, consumed: 0 }
  }

  if (usage.tokens_remaining < cost) {
    return {
      ok: false,
      error: 'INSUFFICIENT_TOKENS',
      usage,
      consumed: 0,
    }
  }

  const updatedUsage: TutorDailyUsageRow = {
    ...usage,
    tokens_used: usage.tokens_used + cost,
    tokens_remaining: usage.tokens_remaining - cost,
  }

  const { data: updated, error: updateError } = await supabase
    .from('ai_tutor_daily_usage')
    .update({
      daily_token_limit: updatedUsage.daily_token_limit,
      tokens_used: updatedUsage.tokens_used,
      tokens_remaining: updatedUsage.tokens_remaining,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .eq('date', dateKey)
    .select('user_id, date, daily_token_limit, tokens_used, tokens_remaining')
    .single()

  if (updateError || !updated) {
    return {
      ok: false,
      error: 'USAGE_ROW_UPDATE_FAILED',
      usage,
      consumed: 0,
    }
  }

  return {
    ok: true,
    usage: toUsageRow(userId, dateKey, updatedUsage.daily_token_limit, updated as Partial<TutorDailyUsageRow>),
    consumed: cost,
  }
}

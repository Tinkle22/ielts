import { NextResponse } from 'next/server'
import { ensureAdmin } from '@/lib/adminGuard'

type SubscriberRow = {
  id: string
  user_id: string
  plan_id: string
  status: string
  amount: number | null
  currency: string | null
  start_date: string | null
  end_date: string | null
  cancel_at_period_end?: boolean | null
  recurring_enabled?: boolean | null
  recurring_status?: string | null
  next_billing_date?: string | null
  created_at: string
  updated_at: string
  profiles?: { email?: string | null } | { email?: string | null }[] | null
}

const PAID_PLANS = ['standard', 'premium', 'oneoff'] as const
const REVENUE_STATUSES = new Set(['active', 'cancelled', 'expired'])

const toMoney = (value: number) => Math.round(value * 100) / 100

const parsePositiveInt = (value: string | null, fallback: number, min: number, max: number) => {
  const parsed = Number.parseInt(value ?? '', 10)
  if (Number.isNaN(parsed)) return fallback
  return Math.min(Math.max(parsed, min), max)
}

const mapEmail = (profiles: SubscriberRow['profiles']) => {
  if (!profiles) return null
  if (Array.isArray(profiles)) return profiles[0]?.email ?? null
  return profiles.email ?? null
}

const computeSummary = (items: SubscriberRow[]) => {
  const now = Date.now()
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000)

  let activePaidSubscribers = 0
  let mrr = 0
  let revenue30d = 0
  let lifetimeRevenue = 0

  for (const item of items) {
    const amount = Number(item.amount ?? 0)
    if (!Number.isFinite(amount) || amount <= 0) continue

    const plan = item.plan_id
    const status = (item.status || '').toLowerCase()
    const createdAt = new Date(item.created_at)

    if (REVENUE_STATUSES.has(status)) {
      lifetimeRevenue += amount
      if (createdAt >= thirtyDaysAgo) {
        revenue30d += amount
      }
    }

    if (status === 'active' && PAID_PLANS.includes(plan as (typeof PAID_PLANS)[number])) {
      activePaidSubscribers += 1
      if (plan === 'standard' || plan === 'premium') {
        mrr += amount
      }
    }
  }

  return {
    activePaidSubscribers,
    mrr: toMoney(mrr),
    revenue30d: toMoney(revenue30d),
    lifetimeRevenue: toMoney(lifetimeRevenue),
  }
}

export async function GET(request: Request) {
  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })

  const { searchParams } = new URL(request.url)
  const q = (searchParams.get('q') ?? '').trim().toLowerCase()
  const plan = (searchParams.get('plan') ?? '').trim().toLowerCase()
  const subscriptionStatus = (searchParams.get('status') ?? '').trim().toLowerCase()
  const recurring = (searchParams.get('recurring') ?? '').trim().toLowerCase()

  const page = parsePositiveInt(searchParams.get('page'), 1, 1, 10_000)
  const pageSize = parsePositiveInt(searchParams.get('pageSize'), 20, 1, 100)
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let userIdsFilter: string[] | null = null
  if (q) {
    const { data: users, error: userLookupError } = await supabase
      .from('profiles')
      .select('id,email')
      .ilike('email', `%${q}%`)
      .limit(200)

    if (userLookupError) {
      return NextResponse.json({ error: userLookupError.message }, { status: 500 })
    }

    userIdsFilter = (users ?? []).map((u) => u.id)
    if (userIdsFilter.length === 0) {
      return NextResponse.json({ items: [], summary: computeSummary([]), page, pageSize, total: 0 })
    }
  }

  let summaryQuery = supabase
    .from('subscriptions')
    .select('id,plan_id,status,amount,currency,created_at')

  if (userIdsFilter) summaryQuery = summaryQuery.in('user_id', userIdsFilter)
  if (plan) summaryQuery = summaryQuery.eq('plan_id', plan)
  if (subscriptionStatus) summaryQuery = summaryQuery.eq('status', subscriptionStatus)
  if (recurring === 'true' || recurring === 'false') {
    summaryQuery = summaryQuery.eq('recurring_enabled', recurring === 'true')
  }

  const { data: summaryRows, error: summaryError } = await summaryQuery
  if (summaryError) {
    return NextResponse.json({ error: summaryError.message }, { status: 500 })
  }

  let listQuery = supabase
    .from('subscriptions')
    .select(
      'id,user_id,plan_id,status,amount,currency,start_date,end_date,cancel_at_period_end,recurring_enabled,recurring_status,next_billing_date,created_at,updated_at,profiles(email)',
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })

  if (userIdsFilter) listQuery = listQuery.in('user_id', userIdsFilter)
  if (plan) listQuery = listQuery.eq('plan_id', plan)
  if (subscriptionStatus) listQuery = listQuery.eq('status', subscriptionStatus)
  if (recurring === 'true' || recurring === 'false') {
    listQuery = listQuery.eq('recurring_enabled', recurring === 'true')
  }

  const { data, error, count } = await listQuery.range(from, to)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const items = ((data ?? []) as SubscriberRow[]).map((row) => ({
    ...row,
    email: mapEmail(row.profiles),
  }))

  return NextResponse.json({
    items,
    page,
    pageSize,
    total: count ?? 0,
    summary: computeSummary((summaryRows ?? []) as SubscriberRow[]),
  })
}

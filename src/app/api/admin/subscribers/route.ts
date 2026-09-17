import { NextResponse } from 'next/server'
import { ensureAdmin } from '@/lib/adminGuard'
import { computeExpiryDate, MAX_STUDY_DAYS, MIN_STUDY_DAYS } from '@/lib/dayPricing'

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

const GIFT_PLANS = new Set(['oneoff', 'standard', 'premium'])

type GiftPayload = {
  user_id?: string
  email?: string
  plan_id?: string
  days?: number
  note?: string
}

export async function POST(request: Request) {
  const { ok, status, supabase, user } = await ensureAdmin()
  if (!ok || !supabase || !user) {
    return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })
  }

  const payload = (await request.json().catch(() => null)) as GiftPayload | null
  if (!payload) {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
  const userIdInput = typeof payload.user_id === 'string' ? payload.user_id.trim() : ''
  if (!email && !userIdInput) {
    return NextResponse.json({ error: 'Provide a user email or user_id.' }, { status: 400 })
  }

  const planId = (typeof payload.plan_id === 'string' ? payload.plan_id.trim().toLowerCase() : 'oneoff') || 'oneoff'
  if (!GIFT_PLANS.has(planId)) {
    return NextResponse.json({ error: 'plan_id must be oneoff, standard, or premium.' }, { status: 400 })
  }

  const daysRaw = Number(payload.days)
  if (!Number.isInteger(daysRaw) || daysRaw < MIN_STUDY_DAYS || daysRaw > MAX_STUDY_DAYS) {
    return NextResponse.json(
      { error: `days must be an integer between ${MIN_STUDY_DAYS} and ${MAX_STUDY_DAYS}.` },
      { status: 400 }
    )
  }

  const note = typeof payload.note === 'string' ? payload.note.trim().slice(0, 500) : ''

  let targetUserId = userIdInput
  let targetEmail: string | null = email || null

  if (email) {
    const { data: profileByEmail, error: emailLookupError } = await supabase
      .from('profiles')
      .select('id,email')
      .ilike('email', email.replace(/[%_]/g, '\\$&'))
      .limit(1)
      .maybeSingle()

    if (emailLookupError) {
      return NextResponse.json({ error: emailLookupError.message }, { status: 500 })
    }
    if (!profileByEmail) {
      return NextResponse.json({ error: 'No user found with that email.' }, { status: 404 })
    }
    if (userIdInput && userIdInput !== profileByEmail.id) {
      return NextResponse.json({ error: 'email and user_id do not match the same user.' }, { status: 400 })
    }
    targetUserId = profileByEmail.id
    targetEmail = profileByEmail.email ?? email
  } else {
    const { data: profileById, error: idLookupError } = await supabase
      .from('profiles')
      .select('id,email')
      .eq('id', targetUserId)
      .maybeSingle()

    if (idLookupError) {
      return NextResponse.json({ error: idLookupError.message }, { status: 500 })
    }
    if (!profileById) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 })
    }
    targetEmail = profileById.email ?? null
  }

  const now = new Date()
  const endDate = computeExpiryDate(now, daysRaw)
  const nowIso = now.toISOString()
  const endIso = endDate.toISOString()

  const { error: expireExistingError } = await supabase
    .from('subscriptions')
    .update({
      status: 'expired',
      end_date: nowIso,
      updated_at: nowIso,
      recurring_enabled: false,
      recurring_status: 'expired',
    })
    .eq('user_id', targetUserId)
    .eq('status', 'active')

  if (expireExistingError) {
    return NextResponse.json({ error: expireExistingError.message }, { status: 500 })
  }

  const { data: gifted, error: insertError } = await supabase
    .from('subscriptions')
    .insert({
      user_id: targetUserId,
      plan_id: planId,
      status: 'active',
      amount: 0,
      currency: 'USD',
      start_date: nowIso,
      end_date: endIso,
      purchase_date: nowIso,
      expiry_date: endIso,
      selected_days: daysRaw,
      base_price: 0,
      discount_rate: 0,
      discount_amount: 0,
      final_price: 0,
      cancel_at_period_end: false,
      cancelled_at: null,
      recurring_enabled: false,
      recurring_status: null,
      next_billing_date: null,
      payment_provider: 'admin_gift',
      customer_email: targetEmail,
      transaction_token: `gift_${now.getTime()}`,
    })
    .select(
      'id,user_id,plan_id,status,amount,currency,start_date,end_date,selected_days,payment_provider,created_at'
    )
    .single()

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 })
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    action: 'admin_gift_subscription',
    target_id: gifted.id,
    metadata: {
      user_id: targetUserId,
      email: targetEmail,
      plan_id: planId,
      days: daysRaw,
      end_date: endIso,
      note: note || null,
    },
  })

  return NextResponse.json({ ok: true, subscription: gifted })
}

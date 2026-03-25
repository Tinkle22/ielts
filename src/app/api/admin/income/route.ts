import { NextResponse } from 'next/server'
import { ensureAdmin } from '@/lib/adminGuard'

type IncomeRow = {
  id: string
  user_id: string
  plan_id: string
  status: string
  amount: number | null
  currency: string | null
  created_at: string
  start_date: string | null
  end_date: string | null
  recurring_enabled?: boolean | null
  profiles?: { email?: string | null } | { email?: string | null }[] | null
}

const REVENUE_STATUSES = new Set(['active', 'cancelled', 'expired'])

const toMoney = (value: number) => Math.round(value * 100) / 100

const getEmail = (profiles: IncomeRow['profiles']) => {
  if (!profiles) return null
  if (Array.isArray(profiles)) return profiles[0]?.email ?? null
  return profiles.email ?? null
}

export async function GET(request: Request) {
  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })

  const { searchParams } = new URL(request.url)
  const months = Math.min(Math.max(Number.parseInt(searchParams.get('months') ?? '6', 10), 3), 24)

  const now = new Date()
  const startWindow = new Date(now)
  startWindow.setMonth(startWindow.getMonth() - (months - 1))
  startWindow.setDate(1)
  startWindow.setHours(0, 0, 0, 0)

  const { data: allRevenueRows, error: allRevenueError } = await supabase
    .from('subscriptions')
    .select('id,user_id,plan_id,status,amount,currency,created_at,start_date,end_date,recurring_enabled,profiles(email)')
    .order('created_at', { ascending: false })

  if (allRevenueError) {
    return NextResponse.json({ error: allRevenueError.message }, { status: 500 })
  }

  const rows = ((allRevenueRows ?? []) as IncomeRow[]).filter((row) => REVENUE_STATUSES.has((row.status || '').toLowerCase()))

  let lifetimeRevenue = 0
  let revenue30d = 0
  let thisMonthRevenue = 0
  let activeMrr = 0
  let activeSubscribers = 0

  const days30Ago = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

  const monthlyMap = new Map<string, { month: string; revenue: number; count: number }>()
  for (let i = 0; i < months; i += 1) {
    const d = new Date(startWindow)
    d.setMonth(startWindow.getMonth() + i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    monthlyMap.set(key, { month: key, revenue: 0, count: 0 })
  }

  for (const row of rows) {
    const amount = Number(row.amount ?? 0)
    if (!Number.isFinite(amount) || amount <= 0) continue

    const createdAt = new Date(row.created_at)
    const status = (row.status || '').toLowerCase()

    lifetimeRevenue += amount
    if (createdAt >= days30Ago) revenue30d += amount
    if (createdAt.getFullYear() === now.getFullYear() && createdAt.getMonth() === now.getMonth()) {
      thisMonthRevenue += amount
    }

    if (status === 'active') {
      activeSubscribers += 1
      if (row.plan_id === 'standard' || row.plan_id === 'premium') {
        activeMrr += amount
      }
    }

    if (createdAt >= startWindow) {
      const key = `${createdAt.getFullYear()}-${String(createdAt.getMonth() + 1).padStart(2, '0')}`
      const bucket = monthlyMap.get(key)
      if (bucket) {
        bucket.revenue += amount
        bucket.count += 1
      }
    }
  }

  const monthly = Array.from(monthlyMap.values()).map((m) => ({
    ...m,
    revenue: toMoney(m.revenue),
  }))

  const recentTransactions = rows.slice(0, 25).map((row) => ({
    id: row.id,
    email: getEmail(row.profiles),
    plan_id: row.plan_id,
    status: row.status,
    amount: row.amount,
    currency: row.currency,
    created_at: row.created_at,
  }))

  return NextResponse.json({
    metrics: {
      lifetimeRevenue: toMoney(lifetimeRevenue),
      revenue30d: toMoney(revenue30d),
      thisMonthRevenue: toMoney(thisMonthRevenue),
      activeMrr: toMoney(activeMrr),
      activeSubscribers,
    },
    monthly,
    recentTransactions,
  })
}

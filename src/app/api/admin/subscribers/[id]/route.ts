import { NextResponse } from 'next/server'
import { ensureAdmin } from '@/lib/adminGuard'

type UpdateAction = 'cancel_at_period_end' | 'reactivate' | 'expire_now'

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  const { ok, status, supabase, user } = await ensureAdmin()
  if (!ok || !supabase || !user) {
    return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })
  }

  const payload = (await request.json().catch(() => null)) as { action?: UpdateAction } | null
  const action = payload?.action
  if (!action) {
    return NextResponse.json({ error: 'Action is required.' }, { status: 400 })
  }

  const subscriptionId = params.id
  const { data: sub, error: subError } = await supabase
    .from('subscriptions')
    .select('id,status,cancel_at_period_end,plan_id,end_date,recurring_enabled')
    .eq('id', subscriptionId)
    .maybeSingle()

  if (subError) {
    return NextResponse.json({ error: subError.message }, { status: 500 })
  }
  if (!sub) {
    return NextResponse.json({ error: 'Subscription not found.' }, { status: 404 })
  }

  const now = new Date().toISOString()
  let updates: Record<string, unknown> = { updated_at: now }

  if (action === 'cancel_at_period_end') {
    updates = {
      ...updates,
      cancel_at_period_end: true,
      cancelled_at: now,
      recurring_enabled: false,
      recurring_status: 'cancelled',
    }
  }

  if (action === 'reactivate') {
    updates = {
      ...updates,
      cancel_at_period_end: false,
      cancelled_at: null,
      recurring_enabled: sub.plan_id === 'standard' || sub.plan_id === 'premium',
      recurring_status: sub.plan_id === 'standard' || sub.plan_id === 'premium' ? 'active' : null,
      status: sub.status === 'expired' ? 'active' : sub.status,
    }
  }

  if (action === 'expire_now') {
    updates = {
      ...updates,
      status: 'expired',
      end_date: now,
      cancel_at_period_end: false,
      recurring_enabled: false,
      recurring_status: 'expired',
    }
  }

  const { error: updateError } = await supabase
    .from('subscriptions')
    .update(updates)
    .eq('id', subscriptionId)

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 })
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    action: 'admin_update_subscription',
    target_id: subscriptionId,
    metadata: { action, updates },
  })

  return NextResponse.json({ ok: true })
}

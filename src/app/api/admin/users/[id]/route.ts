import { NextResponse } from 'next/server'
import { ensureAdmin } from '@/lib/adminGuard'

export async function GET(
  _request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })

  const userId = params.id
  const { data: profile, error: pErr } = await supabase
    .from('profiles')
    .select('id,email,target_band,role,created_at')
    .eq('id', userId)
    .maybeSingle()
  if (pErr) {
    console.error('[Admin User Detail] Profile fetch error:', pErr)
    return NextResponse.json({ error: pErr.message }, { status: 500 })
  }
  if (!profile) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { count: writingCount, error: wErr } = await supabase
    .from('writing_submissions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
  if (wErr) {
    console.error('[Admin User Detail] Writing stats error:', wErr)
    return NextResponse.json({ error: wErr.message }, { status: 500 })
  }

  const { count: speakingCount, error: sErr } = await supabase
    .from('speaking_submissions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
  if (sErr) {
    console.error('[Admin User Detail] Speaking stats error:', sErr)
    return NextResponse.json({ error: sErr.message }, { status: 500 })
  }

  return NextResponse.json({
    profile,
    stats: {
      writing_submissions: writingCount ?? 0,
      speaking_submissions: speakingCount ?? 0,
    },
  })
}

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })
  const userId = params.id
  const payload = await request.json().catch(() => ({}))
  const updates: Record<string, unknown> = {}

  if (typeof payload.role === 'string' && (payload.role === 'user' || payload.role === 'admin')) {
    updates.role = payload.role
  }
  if (typeof payload.target_band === 'string') {
    updates.target_band = payload.target_band
  }
  if (typeof payload.disabled === 'boolean') {
    updates.disabled = payload.disabled
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
  }

  const { error } = await supabase.from('profiles').update(updates).eq('id', userId)
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  await supabase.from('audit_logs').insert({
    actor_id: (await supabase.auth.getUser()).data.user?.id,
    action: 'admin_update_user',
    target_id: userId,
    metadata: updates,
  })
  return NextResponse.json({ ok: true })
}

export async function DELETE(
  _request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })
  const userId = params.id

  const updates = { disabled: true }
  const { error: pErr } = await supabase.from('profiles').update(updates).eq('id', userId)
  if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 })

  const now = new Date().toISOString()
  const { error: wErr } = await supabase
    .from('writing_submissions')
    .update({ deleted_at: now })
    .eq('user_id', userId)
  if (wErr) return NextResponse.json({ error: wErr.message }, { status: 500 })
  const { error: sErr } = await supabase
    .from('speaking_submissions')
    .update({ deleted_at: now })
    .eq('user_id', userId)
  if (sErr) return NextResponse.json({ error: sErr.message }, { status: 500 })

  await supabase.from('audit_logs').insert({
    actor_id: (await supabase.auth.getUser()).data.user?.id,
    action: 'admin_delete_user',
    target_id: userId,
    metadata: { disabled: true, deleted_at: now },
  })

  return NextResponse.json({ ok: true })
}

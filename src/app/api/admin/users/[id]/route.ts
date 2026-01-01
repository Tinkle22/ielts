/* eslint-disable @typescript-eslint/no-require-imports */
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
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  const { searchParams } = new URL(request.url)
  const permanent = searchParams.get('permanent') === 'true'

  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })
  const userId = params.id

  if (permanent) {
    // 1. Delete profile (cascades to submissions, notifications, etc. if DB configured correctly)
    // If not cascading, we must delete manually. Let's assume manual for safety.
    
    // Delete submissions
    await supabase.from('writing_submissions').delete().eq('user_id', userId)
    await supabase.from('speaking_submissions').delete().eq('user_id', userId)
    
    // Delete profile
    const { error } = await supabase.from('profiles').delete().eq('id', userId)
    
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // We CANNOT delete from auth.users via Supabase client directly in most setups unless using service role key 
    // and special config. ensureAdmin uses a server client with standard permissions + admin role check.
    // To delete from auth.users, we need the SERVICE_ROLE_KEY client.
    
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createClient } = require('@supabase/supabase-js')
    
    // Ensure service role key is available, or log error
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        console.error("SUPABASE_SERVICE_ROLE_KEY missing, cannot delete auth user")
        // We still return 200 because profile/data is gone, effectively "deleting" the user from the app perspective
        // but the auth record remains.
    } else {
        const adminAuthClient = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        {
            auth: {
            autoRefreshToken: false,
            persistSession: false
            }
        }
        )
        
        const { error: authErr } = await adminAuthClient.auth.admin.deleteUser(userId)
        if (authErr) {
            console.error("Failed to delete auth user:", authErr)
            // Return 200 anyway if profile is gone, but warn log
        }
    }

    await supabase.from('audit_logs').insert({
      actor_id: (await supabase.auth.getUser()).data.user?.id,
      action: 'admin_delete_user_permanent',
      target_id: userId,
      metadata: { permanent: true },
    })

    return NextResponse.json({ ok: true })
  }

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

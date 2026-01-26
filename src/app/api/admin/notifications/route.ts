import { NextResponse } from 'next/server'
import { ensureAdmin } from '@/lib/adminGuard'

export async function POST(request: Request) {
  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })

  const body = await request.json()
  const { title, message, type, user_id, target_audience } = body

  if (!title || !message) {
    return NextResponse.json({ error: 'Title and message are required' }, { status: 400 })
  }

  try {
    let userIds: string[] = []

    if (target_audience === 'all') {
      const { data: profiles, error: pErr } = await supabase
        .from('profiles')
        .select('id')
      
      if (pErr) throw pErr
      userIds = profiles.map(p => p.id)
    } else if (user_id) {
      userIds = [user_id]
    } else {
        return NextResponse.json({ error: 'Target audience or user_id required' }, { status: 400 })
    }

    if (userIds.length === 0) {
        return NextResponse.json({ message: 'No users to notify' })
    }

    const notifications = userIds.map(uid => ({
      user_id: uid,
      title,
      message,
      type: type || 'info',
      is_read: false
    }))

    const { error: nErr } = await supabase
      .from('notifications')
      .insert(notifications)

    if (nErr) throw nErr

    return NextResponse.json({ success: true, count: userIds.length })

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Error sending notifications:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

import { NextResponse } from 'next/server'
import { ensureAdmin } from '@/lib/adminGuard'

export async function GET(request: Request) {
  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })

  const { searchParams } = new URL(request.url)
  const action = searchParams.get('action') ?? ''
  const target_id = searchParams.get('target_id') ?? ''
  const page = Math.max(parseInt(searchParams.get('page') || '1', 10), 1)
  const pageSize = Math.min(Math.max(parseInt(searchParams.get('pageSize') || '20', 10), 1), 100)
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = supabase
    .from('audit_logs')
    .select('id,actor_id,action,target_id,metadata,created_at', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (action) query = query.eq('action', action)
  if (target_id) query = query.eq('target_id', target_id)

  const { data, error, count } = await query.range(from, to)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ items: data ?? [], page, pageSize, total: count ?? 0 })
}


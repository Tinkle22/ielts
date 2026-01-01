import { NextResponse } from 'next/server'
import { ensureAdmin } from '@/lib/adminGuard'

export async function GET(request: Request) {
  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })

  const { searchParams } = new URL(request.url)
  const q = searchParams.get('q') ?? ''
  const role = searchParams.get('role') ?? ''
  const page = Math.max(parseInt(searchParams.get('page') || '1', 10), 1)
  const pageSize = Math.min(Math.max(parseInt(searchParams.get('pageSize') || '20', 10), 1), 100)
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = supabase
    .from('profiles')
    .select('id,email,target_band,role,created_at', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (q) {
    query = query.ilike('email', `%${q}%`)
  }
  if (role === 'user' || role === 'admin') {
    query = query.eq('role', role)
  }
  const { data, error, count } = await query.range(from, to)
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ items: data ?? [], page, pageSize, total: count ?? 0 })
}


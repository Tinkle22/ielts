import { NextResponse } from 'next/server'
import { ensureAdmin } from '@/lib/adminGuard'

function csvEscape(value: string) {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export async function GET() {
  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })

  const { data, error } = await supabase
    .from('profiles')
    .select('email')
    .not('email', 'is', null)
    .order('created_at', { ascending: false })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const emails = (data ?? [])
    .map((row) => row.email)
    .filter((email): email is string => typeof email === 'string' && email.length > 0)

  const csv = ['email', ...emails.map((e) => csvEscape(e))].join('\n')

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="emails-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}

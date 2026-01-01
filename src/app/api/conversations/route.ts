import { NextResponse } from 'next/server'
import { getServerSupabase } from '@/lib/adminGuard'

export async function GET(request: Request) {
  const supabase = await getServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Check role
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const isAdmin = profile?.role === 'admin'

  let query = supabase
    .from('conversations')
    .select(`
      *,
      profiles:user_id (email)
    `)
    .order('updated_at', { ascending: false })

  if (!isAdmin) {
    query = query.eq('user_id', user.id)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching conversations:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data)
}

export async function POST(request: Request) {
  const supabase = await getServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const { subject } = body

  // Users create conversations with themselves as user_id
  // Admins could theoretically create conversations with specific users, but let's stick to user-initiated for now
  // Or if admin initiates, they must provide user_id.

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const isAdmin = profile?.role === 'admin'
  let targetUserId = user.id

  if (isAdmin && body.user_id) {
    targetUserId = body.user_id
  }

  const { data, error } = await supabase
    .from('conversations')
    .insert({
      user_id: targetUserId,
      subject: subject || 'No Subject',
      status: 'open'
    })
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // If initial message provided
  if (body.message) {
    await supabase.from('messages').insert({
      conversation_id: data.id,
      sender_id: user.id,
      content: body.message
    })
  }

  return NextResponse.json(data)
}

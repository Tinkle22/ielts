import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/adminGuard';

export async function GET(request: Request) {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type') ?? 'all';
  const part = searchParams.get('part') ?? '';

  if (type === 'writing') {
    const { data, error } = await supabase
      .from('writing_questions')
      .select('id,prompt,created_at')
      .order('created_at', { ascending: false });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ items: data ?? [] });
  }

  if (type === 'speaking') {
    let query = supabase
      .from('speaking_questions')
      .select('id,part,title,topic,questions,bullets,created_at')
      .order('created_at', { ascending: false });

    if (part === 'part-1' || part === 'part-2' || part === 'part-3') {
      query = query.eq('part', part);
    }

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ items: data ?? [] });
  }

  const [{ data: writing, error: wErr }, { data: speaking, error: sErr }] = await Promise.all([
    supabase.from('writing_questions').select('id,prompt,created_at').order('created_at', { ascending: false }),
    supabase
      .from('speaking_questions')
      .select('id,part,title,topic,questions,bullets,created_at')
      .order('created_at', { ascending: false }),
  ]);

  if (wErr || sErr) {
    return NextResponse.json({ error: wErr?.message || sErr?.message || 'Failed to load questions' }, { status: 500 });
  }

  return NextResponse.json({ writing: writing ?? [], speaking: speaking ?? [] });
}

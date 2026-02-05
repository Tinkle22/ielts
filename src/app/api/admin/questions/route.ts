import { NextResponse } from 'next/server'
import { ensureAdmin } from '@/lib/adminGuard'

type WritingPayload = {
  type: 'writing'
  prompt?: string
}

type SpeakingPayload = {
  type: 'speaking'
  part?: 'part-1' | 'part-2' | 'part-3'
  id?: string
  title?: string
  questions?: string[]
  topic?: string
  bullets?: string[]
}

const normalizeText = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

const normalizeArray = (value: unknown) =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean)
    : []

const normalizeId = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : '')

export async function GET(request: Request) {
  const { ok, status, supabase } = await ensureAdmin()
  if (!ok || !supabase) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })

  const { searchParams } = new URL(request.url)
  const type = searchParams.get('type') ?? 'all'
  const part = searchParams.get('part') ?? ''

  if (type === 'writing') {
    const { data, error } = await supabase
      .from('writing_questions')
      .select('id,prompt,created_at')
      .order('created_at', { ascending: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ items: data ?? [] })
  }

  if (type === 'speaking') {
    let query = supabase
      .from('speaking_questions')
      .select('id,part,title,topic,questions,bullets,created_at')
      .order('created_at', { ascending: false })

    if (part === 'part-1' || part === 'part-2' || part === 'part-3') {
      query = query.eq('part', part)
    }

    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ items: data ?? [] })
  }

  const [{ data: writing, error: wErr }, { data: speaking, error: sErr }] = await Promise.all([
    supabase.from('writing_questions').select('id,prompt,created_at').order('created_at', { ascending: false }),
    supabase
      .from('speaking_questions')
      .select('id,part,title,topic,questions,bullets,created_at')
      .order('created_at', { ascending: false }),
  ])

  if (wErr || sErr) {
    return NextResponse.json({ error: wErr?.message || sErr?.message || 'Failed to load questions' }, { status: 500 })
  }

  return NextResponse.json({ writing: writing ?? [], speaking: speaking ?? [] })
}

export async function PUT(request: Request) {
  const { ok, status, supabase, user } = await ensureAdmin()
  if (!ok || !supabase || !user) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })

  const payload = (await request.json().catch(() => null)) as WritingPayload | SpeakingPayload | null
  if (!payload || typeof payload !== 'object') {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
  }

  if (payload.type === 'writing') {
    const id = normalizeId((payload as { id?: string }).id)
    const prompt = normalizeText(payload.prompt)
    if (!id) return NextResponse.json({ error: 'Question id is required' }, { status: 400 })
    if (!prompt) return NextResponse.json({ error: 'Prompt is required' }, { status: 400 })

    const { error } = await supabase
      .from('writing_questions')
      .update({ prompt })
      .eq('id', id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    await supabase.from('audit_logs').insert({
      actor_id: user.id,
      action: 'admin_update_writing_question',
      target_id: id,
      metadata: { prompt },
    })

    return NextResponse.json({ ok: true })
  }

  if (payload.type === 'speaking') {
    const id = normalizeId(payload.id)
    const part = payload.part
    if (!id) return NextResponse.json({ error: 'Question id is required' }, { status: 400 })
    if (part !== 'part-1' && part !== 'part-2' && part !== 'part-3') {
      return NextResponse.json({ error: 'Valid part is required' }, { status: 400 })
    }

    if (part === 'part-2') {
      const topic = normalizeText(payload.topic)
      const bullets = normalizeArray(payload.bullets)
      if (!topic) return NextResponse.json({ error: 'Topic is required' }, { status: 400 })
      if (bullets.length === 0) return NextResponse.json({ error: 'At least one bullet is required' }, { status: 400 })

      const { error } = await supabase
        .from('speaking_questions')
        .update({ topic, bullets })
        .eq('id', id)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      await supabase.from('audit_logs').insert({
        actor_id: user.id,
        action: 'admin_update_speaking_question',
        target_id: id,
        metadata: { part, topic, bullets },
      })

      return NextResponse.json({ ok: true })
    }

    const title = normalizeText(payload.title)
    const questions = normalizeArray(payload.questions)
    if (!title) return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    if (questions.length === 0) return NextResponse.json({ error: 'At least one question is required' }, { status: 400 })

    const { error } = await supabase
      .from('speaking_questions')
      .update({ title, questions })
      .eq('id', id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    await supabase.from('audit_logs').insert({
      actor_id: user.id,
      action: 'admin_update_speaking_question',
      target_id: id,
      metadata: { part, title, questions },
    })

    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid question type' }, { status: 400 })
}

export async function POST(request: Request) {
  const { ok, status, supabase, user } = await ensureAdmin()
  if (!ok || !supabase || !user) return NextResponse.json({ error: 'Forbidden' }, { status: status || 403 })

  const payload = (await request.json().catch(() => null)) as WritingPayload | SpeakingPayload | null
  if (!payload || typeof payload !== 'object') {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
  }

  if (payload.type === 'writing') {
    const prompt = normalizeText(payload.prompt)
    if (!prompt) return NextResponse.json({ error: 'Prompt is required' }, { status: 400 })

    const { data, error } = await supabase
      .from('writing_questions')
      .insert({ prompt, created_by: user.id })
      .select('id')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    await supabase.from('audit_logs').insert({
      actor_id: user.id,
      action: 'admin_add_writing_question',
      target_id: data?.id ?? null,
      metadata: { prompt },
    })

    return NextResponse.json({ ok: true, id: data?.id })
  }

  if (payload.type === 'speaking') {
    const part = payload.part
    if (part !== 'part-1' && part !== 'part-2' && part !== 'part-3') {
      return NextResponse.json({ error: 'Valid part is required' }, { status: 400 })
    }

    if (part === 'part-2') {
      const topic = normalizeText(payload.topic)
      const bullets = normalizeArray(payload.bullets)
      if (!topic) return NextResponse.json({ error: 'Topic is required' }, { status: 400 })
      if (bullets.length === 0) return NextResponse.json({ error: 'At least one bullet is required' }, { status: 400 })

      const { data, error } = await supabase
        .from('speaking_questions')
        .insert({ part, topic, bullets, created_by: user.id })
        .select('id')
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      await supabase.from('audit_logs').insert({
        actor_id: user.id,
        action: 'admin_add_speaking_question',
        target_id: data?.id ?? null,
        metadata: { part, topic, bullets },
      })

      return NextResponse.json({ ok: true, id: data?.id })
    }

    const title = normalizeText(payload.title)
    const questions = normalizeArray(payload.questions)
    if (!title) return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    if (questions.length === 0) return NextResponse.json({ error: 'At least one question is required' }, { status: 400 })

    const { data, error } = await supabase
      .from('speaking_questions')
      .insert({ part, title, questions, created_by: user.id })
      .select('id')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    await supabase.from('audit_logs').insert({
      actor_id: user.id,
      action: 'admin_add_speaking_question',
      target_id: data?.id ?? null,
      metadata: { part, title, questions },
    })

    return NextResponse.json({ ok: true, id: data?.id })
  }

  return NextResponse.json({ error: 'Invalid question type' }, { status: 400 })
}

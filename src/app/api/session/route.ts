/**
 * POST /api/session/register
 * Called immediately after login to register a new session token.
 * Any previously active sessions for this user are invalidated (account-sharing prevention).
 *
 * POST /api/session/heartbeat
 * Called every ~60s from authenticated pages to refresh last_seen_at.
 * Returns 409 if the token has been invalidated by a newer login elsewhere.
 *
 * POST /api/session/end
 * Called on sign-out to cleanly invalidate the session.
 */

import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { randomBytes } from 'crypto'

const SESSION_COOKIE = 'ielts_sid'
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30 // 30 days
const SESSION_TOKEN_BYTES = 32

// ── Supabase admin client (bypasses RLS for session management) ─────────────
function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL')
  }

  // Use the service role key so RLS does not block cross-row invalidations
  const { createClient } = require('@supabase/supabase-js')
  return createClient(url, serviceKey, { auth: { persistSession: false } })
}

// ── Supabase client using the request cookies (validates calling user) ───────
async function getUserSupabase() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch { /* noop in RSC */ }
        },
      },
    }
  )
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { action?: string } | null
    const action = body?.action

    if (!action || !['register', 'heartbeat', 'end'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action.' }, { status: 400 })
    }

    const userSupabase = await getUserSupabase()
    const { data: { user } } = await userSupabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const adminDb = getAdminSupabase()
    const cookieStore = await cookies()
    const now = new Date().toISOString()
    const forwardedFor = request.headers.get('x-forwarded-for')
    const ip = forwardedFor ? forwardedFor.split(',')[0].trim() : request.headers.get('x-real-ip') ?? 'unknown'
    const userAgent = request.headers.get('user-agent') ?? 'unknown'

    // ── REGISTER ─────────────────────────────────────────────────────────────
    if (action === 'register') {
      // 1. Invalidate ALL existing active sessions for this user
      await adminDb
        .from('user_sessions')
        .update({
          is_active: false,
          invalidated_at: now,
          invalidation_reason: 'new_login',
        })
        .eq('user_id', user.id)
        .eq('is_active', true)

      // 2. Create a new session token
      const sessionToken = randomBytes(SESSION_TOKEN_BYTES).toString('hex')

      const { error: insertError } = await adminDb.from('user_sessions').insert({
        user_id: user.id,
        session_token: sessionToken,
        user_agent: userAgent.slice(0, 400),
        ip_address: ip,
        last_seen_at: now,
        created_at: now,
        is_active: true,
      })

      if (insertError) {
        console.error('[session/register] insert error:', insertError)
        return NextResponse.json({ error: 'Could not create session.' }, { status: 500 })
      }

      // 3. Set the httpOnly session cookie
      const response = NextResponse.json({ ok: true })
      response.cookies.set(SESSION_COOKIE, sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: SESSION_MAX_AGE_SECONDS,
      })
      return response
    }

    // ── HEARTBEAT ────────────────────────────────────────────────────────────
    if (action === 'heartbeat') {
      const sessionToken = cookieStore.get(SESSION_COOKIE)?.value

      if (!sessionToken) {
        // No cookie — might be a fresh tab or cookie was cleared
        return NextResponse.json({ valid: false, reason: 'no_cookie' }, { status: 401 })
      }

      const { data: sessionRow, error: lookupError } = await adminDb
        .from('user_sessions')
        .select('id, is_active, invalidation_reason, user_id')
        .eq('session_token', sessionToken)
        .maybeSingle()

      if (lookupError) {
        console.error('[session/heartbeat] lookup error:', lookupError)
        return NextResponse.json({ error: 'Session check failed.' }, { status: 500 })
      }

      if (!sessionRow || sessionRow.user_id !== user.id) {
        return NextResponse.json({ valid: false, reason: 'not_found' }, { status: 401 })
      }

      if (!sessionRow.is_active) {
        // Session was invalidated — someone else logged in with these credentials
        return NextResponse.json(
          { valid: false, reason: sessionRow.invalidation_reason ?? 'invalidated' },
          { status: 409 }
        )
      }

      // Refresh last_seen_at
      await adminDb
        .from('user_sessions')
        .update({ last_seen_at: now })
        .eq('id', sessionRow.id)

      return NextResponse.json({ valid: true })
    }

    // ── END (sign-out) ────────────────────────────────────────────────────────
    if (action === 'end') {
      const sessionToken = cookieStore.get(SESSION_COOKIE)?.value

      if (sessionToken) {
        await adminDb
          .from('user_sessions')
          .update({
            is_active: false,
            invalidated_at: now,
            invalidation_reason: 'sign_out',
          })
          .eq('session_token', sessionToken)
          .eq('user_id', user.id)
      }

      const response = NextResponse.json({ ok: true })
      response.cookies.set(SESSION_COOKIE, '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
      })
      return response
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 })
  } catch (error: unknown) {
    console.error('[session] route error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

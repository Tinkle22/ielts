import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts'
import { clientIp, rateLimit } from '../_shared/rateLimit.ts'
import { createServiceClient, requireUser } from '../_shared/supabase.ts'

function randomToken(bytes = 32) {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405)

  const auth = await requireUser(req)
  if (!auth.ok) return auth.response

  const ip = clientIp(req)
  if (!rateLimit(`session:${auth.user.id}:${ip}`, 30)) {
    return errorResponse('Rate limit exceeded', 429)
  }

  try {
    const body = (await req.json().catch(() => null)) as {
      action?: string
      sessionToken?: string
    } | null
    const action = body?.action
    if (!action || !['register', 'heartbeat', 'end'].includes(action)) {
      return errorResponse('Invalid action.', 400)
    }

    const adminDb = createServiceClient()
    const now = new Date().toISOString()
    const userAgent = (req.headers.get('user-agent') ?? 'unknown').slice(0, 400)
    const clientToken = body?.sessionToken || req.headers.get('x-session-token') || ''

    if (action === 'register') {
      await adminDb
        .from('user_sessions')
        .update({
          is_active: false,
          invalidated_at: now,
          invalidation_reason: 'new_login',
        })
        .eq('user_id', auth.user.id)
        .eq('is_active', true)

      const sessionToken = randomToken()
      const { error: insertError } = await adminDb.from('user_sessions').insert({
        user_id: auth.user.id,
        session_token: sessionToken,
        user_agent: userAgent,
        ip_address: ip,
        last_seen_at: now,
        created_at: now,
        is_active: true,
      })

      if (insertError) {
        console.error('[session/register] insert error:', insertError)
        return errorResponse('Could not create session.', 500)
      }

      return jsonResponse({ ok: true, sessionToken })
    }

    if (action === 'heartbeat') {
      if (!clientToken) {
        return jsonResponse({ valid: false, reason: 'no_token' }, 401)
      }

      const { data: sessionRow, error: lookupError } = await adminDb
        .from('user_sessions')
        .select('id, is_active, invalidation_reason, user_id')
        .eq('session_token', clientToken)
        .maybeSingle()

      if (lookupError) return errorResponse('Session check failed.', 500)
      if (!sessionRow || sessionRow.user_id !== auth.user.id) {
        return jsonResponse({ valid: false, reason: 'not_found' }, 401)
      }
      if (!sessionRow.is_active) {
        return jsonResponse(
          { valid: false, reason: sessionRow.invalidation_reason ?? 'invalidated' },
          409,
        )
      }

      await adminDb.from('user_sessions').update({ last_seen_at: now }).eq('id', sessionRow.id)
      return jsonResponse({ valid: true })
    }

    if (action === 'end') {
      if (clientToken) {
        await adminDb
          .from('user_sessions')
          .update({
            is_active: false,
            invalidated_at: now,
            invalidation_reason: 'sign_out',
          })
          .eq('session_token', clientToken)
          .eq('user_id', auth.user.id)
      }
      return jsonResponse({ ok: true })
    }

    return errorResponse('Unsupported action.', 400)
  } catch (error) {
    console.error('[session] error:', error)
    return errorResponse('Internal Server Error', 500)
  }
})

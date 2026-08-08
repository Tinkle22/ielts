import { createClient, type SupabaseClient, type User } from 'https://esm.sh/@supabase/supabase-js@2.49.1'
import { errorResponse } from './cors.ts'

export function getEnv(name: string): string {
  const value = Deno.env.get(name)?.trim()
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

export function createUserClient(authHeader: string): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL') ?? Deno.env.get('NEXT_PUBLIC_SUPABASE_URL') ?? ''
  const anon =
    Deno.env.get('SUPABASE_ANON_KEY') ??
    Deno.env.get('NEXT_PUBLIC_SUPABASE_ANON_KEY') ??
    ''
  if (!url || !anon) throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY')

  return createClient(url, anon, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL') ?? Deno.env.get('NEXT_PUBLIC_SUPABASE_URL') ?? ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!url || !serviceKey) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

export async function requireUser(req: Request): Promise<
  | { ok: true; user: User; supabase: SupabaseClient; authHeader: string }
  | { ok: false; response: Response }
> {
  const authHeader = req.headers.get('Authorization') ?? ''
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return { ok: false, response: errorResponse('Unauthorized', 401) }
  }

  try {
    const supabase = createUserClient(authHeader)
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()
    if (error || !user) {
      return { ok: false, response: errorResponse('Unauthorized', 401) }
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('disabled')
      .eq('id', user.id)
      .maybeSingle()

    if (profile?.disabled) {
      return { ok: false, response: errorResponse('Account disabled', 403) }
    }

    return { ok: true, user, supabase, authHeader }
  } catch (err) {
    console.error('requireUser failed', err)
    return { ok: false, response: errorResponse('Unauthorized', 401) }
  }
}

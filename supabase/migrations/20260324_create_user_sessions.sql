-- Migration: user_sessions table for concurrent-session guard rails
-- Tracks one active browser session per user account.
-- A session is invalidated when a newer one registers (account-sharing prevention).

CREATE TABLE IF NOT EXISTS public.user_sessions (
  id              uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL,
  session_token   text        NOT NULL,          -- opaque random token stored in an httpOnly cookie
  user_agent      text,
  ip_address      text,
  last_seen_at    timestamptz NOT NULL DEFAULT timezone('utc', now()),
  created_at      timestamptz NOT NULL DEFAULT timezone('utc', now()),
  is_active       boolean     NOT NULL DEFAULT true,
  invalidated_at  timestamptz,
  invalidation_reason text,                       -- e.g. 'new_login', 'sign_out', 'expired'

  CONSTRAINT user_sessions_pkey PRIMARY KEY (id),
  CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Fast lookup by token
CREATE UNIQUE INDEX IF NOT EXISTS user_sessions_token_idx ON public.user_sessions (session_token) WHERE is_active = true;
-- Fast lookup of all active sessions for a user
CREATE INDEX IF NOT EXISTS user_sessions_user_active_idx ON public.user_sessions (user_id) WHERE is_active = true;
-- Cleanup index
CREATE INDEX IF NOT EXISTS user_sessions_last_seen_idx ON public.user_sessions (last_seen_at);

-- RLS: users can only see and touch their own rows
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_own_sessions_select"
  ON public.user_sessions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "users_own_sessions_insert"
  ON public.user_sessions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "users_own_sessions_update"
  ON public.user_sessions FOR UPDATE
  USING (auth.uid() = user_id);

-- Service role (used by API routes via SUPABASE_SERVICE_ROLE_KEY) bypasses RLS automatically.

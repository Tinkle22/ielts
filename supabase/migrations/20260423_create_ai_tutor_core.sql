-- AI Tutor core tables for premium guided coaching

CREATE TABLE IF NOT EXISTS public.ai_tutor_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_band text,
  current_estimated_band numeric,
  exam_date date,
  plan_days integer,
  daily_study_time integer,
  main_weaknesses jsonb NOT NULL DEFAULT '[]'::jsonb,
  preferred_focus text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT ai_tutor_profiles_plan_days_check CHECK (plan_days IS NULL OR (plan_days >= 1 AND plan_days <= 30)),
  CONSTRAINT ai_tutor_profiles_daily_study_time_check CHECK (daily_study_time IS NULL OR daily_study_time >= 0),
  CONSTRAINT ai_tutor_profiles_current_estimated_band_check CHECK (
    current_estimated_band IS NULL OR (current_estimated_band >= 0 AND current_estimated_band <= 9)
  )
);

CREATE TABLE IF NOT EXISTS public.ai_tutor_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  plan_days integer NOT NULL,
  plan_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT ai_tutor_plans_plan_days_check CHECK (plan_days >= 1 AND plan_days <= 30)
);

CREATE TABLE IF NOT EXISTS public.ai_tutor_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_type text NOT NULL,
  prompt text NOT NULL,
  response text NOT NULL,
  token_cost integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT ai_tutor_sessions_token_cost_check CHECK (token_cost >= 0)
);

CREATE TABLE IF NOT EXISTS public.ai_tutor_daily_usage (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  date date NOT NULL,
  daily_token_limit integer NOT NULL,
  tokens_used integer NOT NULL DEFAULT 0,
  tokens_remaining integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (user_id, date),
  CONSTRAINT ai_tutor_daily_usage_daily_token_limit_check CHECK (daily_token_limit >= 0),
  CONSTRAINT ai_tutor_daily_usage_tokens_used_check CHECK (tokens_used >= 0),
  CONSTRAINT ai_tutor_daily_usage_tokens_remaining_check CHECK (tokens_remaining >= 0)
);

CREATE INDEX IF NOT EXISTS ai_tutor_plans_user_created_idx
  ON public.ai_tutor_plans(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ai_tutor_sessions_user_created_idx
  ON public.ai_tutor_sessions(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ai_tutor_daily_usage_date_idx
  ON public.ai_tutor_daily_usage(date);

-- Enable RLS
ALTER TABLE public.ai_tutor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_tutor_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_tutor_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_tutor_daily_usage ENABLE ROW LEVEL SECURITY;

-- Clean up existing policies (idempotent migration behavior)
DROP POLICY IF EXISTS "Users can view their own ai_tutor_profiles" ON public.ai_tutor_profiles;
DROP POLICY IF EXISTS "Users can insert their own ai_tutor_profiles" ON public.ai_tutor_profiles;
DROP POLICY IF EXISTS "Users can update their own ai_tutor_profiles" ON public.ai_tutor_profiles;
DROP POLICY IF EXISTS "Admins can view all ai_tutor_profiles" ON public.ai_tutor_profiles;

DROP POLICY IF EXISTS "Users can view their own ai_tutor_plans" ON public.ai_tutor_plans;
DROP POLICY IF EXISTS "Users can insert their own ai_tutor_plans" ON public.ai_tutor_plans;
DROP POLICY IF EXISTS "Users can update their own ai_tutor_plans" ON public.ai_tutor_plans;
DROP POLICY IF EXISTS "Admins can view all ai_tutor_plans" ON public.ai_tutor_plans;

DROP POLICY IF EXISTS "Users can view their own ai_tutor_sessions" ON public.ai_tutor_sessions;
DROP POLICY IF EXISTS "Users can insert their own ai_tutor_sessions" ON public.ai_tutor_sessions;
DROP POLICY IF EXISTS "Users can update their own ai_tutor_sessions" ON public.ai_tutor_sessions;
DROP POLICY IF EXISTS "Admins can view all ai_tutor_sessions" ON public.ai_tutor_sessions;

DROP POLICY IF EXISTS "Users can view their own ai_tutor_daily_usage" ON public.ai_tutor_daily_usage;
DROP POLICY IF EXISTS "Users can insert their own ai_tutor_daily_usage" ON public.ai_tutor_daily_usage;
DROP POLICY IF EXISTS "Users can update their own ai_tutor_daily_usage" ON public.ai_tutor_daily_usage;
DROP POLICY IF EXISTS "Admins can view all ai_tutor_daily_usage" ON public.ai_tutor_daily_usage;

-- User policies
CREATE POLICY "Users can view their own ai_tutor_profiles"
  ON public.ai_tutor_profiles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own ai_tutor_profiles"
  ON public.ai_tutor_profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own ai_tutor_profiles"
  ON public.ai_tutor_profiles FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own ai_tutor_plans"
  ON public.ai_tutor_plans FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own ai_tutor_plans"
  ON public.ai_tutor_plans FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own ai_tutor_plans"
  ON public.ai_tutor_plans FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own ai_tutor_sessions"
  ON public.ai_tutor_sessions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own ai_tutor_sessions"
  ON public.ai_tutor_sessions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own ai_tutor_sessions"
  ON public.ai_tutor_sessions FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own ai_tutor_daily_usage"
  ON public.ai_tutor_daily_usage FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own ai_tutor_daily_usage"
  ON public.ai_tutor_daily_usage FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own ai_tutor_daily_usage"
  ON public.ai_tutor_daily_usage FOR UPDATE
  USING (auth.uid() = user_id);

-- Admin read policies
CREATE POLICY "Admins can view all ai_tutor_profiles"
  ON public.ai_tutor_profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can view all ai_tutor_plans"
  ON public.ai_tutor_plans FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can view all ai_tutor_sessions"
  ON public.ai_tutor_sessions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can view all ai_tutor_daily_usage"
  ON public.ai_tutor_daily_usage FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );


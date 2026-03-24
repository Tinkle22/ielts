-- Add cancel_at_period_end to subscriptions.
-- When true, the subscription stays active until end_date but no renewal is attempted.

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;

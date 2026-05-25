-- Track Lipila payment metadata for one-time checkout flows.
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS payment_provider text,
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS provider_reference text,
  ADD COLUMN IF NOT EXISTS provider_status text,
  ADD COLUMN IF NOT EXISTS provider_identifier text,
  ADD COLUMN IF NOT EXISTS provider_message text,
  ADD COLUMN IF NOT EXISTS provider_payment_type text,
  ADD COLUMN IF NOT EXISTS provider_verified_at timestamptz;

CREATE INDEX IF NOT EXISTS subscriptions_provider_reference_idx
  ON public.subscriptions(provider_reference);

CREATE INDEX IF NOT EXISTS subscriptions_payment_provider_idx
  ON public.subscriptions(payment_provider);

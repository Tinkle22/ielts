-- Add day-based pricing and access window fields for one-time purchases
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS selected_days integer,
  ADD COLUMN IF NOT EXISTS base_price numeric,
  ADD COLUMN IF NOT EXISTS discount_rate numeric,
  ADD COLUMN IF NOT EXISTS discount_amount numeric,
  ADD COLUMN IF NOT EXISTS final_price numeric,
  ADD COLUMN IF NOT EXISTS purchase_date timestamptz,
  ADD COLUMN IF NOT EXISTS expiry_date timestamptz;

ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_selected_days_check;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_selected_days_check
  CHECK (selected_days IS NULL OR (selected_days >= 1 AND selected_days <= 30));

CREATE INDEX IF NOT EXISTS subscriptions_expiry_date_idx ON public.subscriptions(expiry_date);
CREATE INDEX IF NOT EXISTS subscriptions_selected_days_idx ON public.subscriptions(selected_days);

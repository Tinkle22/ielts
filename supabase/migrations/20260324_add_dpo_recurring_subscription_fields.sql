-- Add DPO recurring/subscription token fields to subscriptions
alter table if exists subscriptions
  add column if not exists customer_email text,
  add column if not exists dpo_customer_token text,
  add column if not exists dpo_subscription_token text,
  add column if not exists recurring_enabled boolean not null default false,
  add column if not exists recurring_status text,
  add column if not exists next_billing_date timestamp with time zone,
  add column if not exists last_billing_attempt_at timestamp with time zone,
  add column if not exists renewal_attempts integer not null default 0,
  add column if not exists dpo_last_transaction_token text,
  add column if not exists dpo_last_result_code text,
  add column if not exists dpo_last_result_explanation text;

create index if not exists subscriptions_dpo_subscription_token_idx
  on subscriptions (dpo_subscription_token);

create index if not exists subscriptions_next_billing_date_idx
  on subscriptions (next_billing_date)
  where recurring_enabled = true;

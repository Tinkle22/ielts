
-- Create subscriptions table
create table if not exists subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  plan_id text not null, -- 'free', 'standard', 'premium', 'oneoff'
  status text not null default 'active', -- 'active', 'cancelled', 'expired'
  start_date timestamp with time zone default timezone('utc'::text, now()) not null,
  end_date timestamp with time zone,
  transaction_token text, -- DPO token
  amount numeric,
  currency text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table subscriptions enable row level security;

-- Policies
create policy "Users can view their own subscriptions"
  on subscriptions for select
  using (auth.uid() = user_id);

create policy "Admins can view all subscriptions"
  on subscriptions for select
  using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid() and profiles.role = 'admin'
    )
  );

-- Function to check subscription limits (example usage)
-- This logic will be handled in application code for flexibility, 
-- but we store the subscription state here.

-- Add indexes
create index if not exists subscriptions_user_id_idx on subscriptions(user_id);
create index if not exists subscriptions_status_idx on subscriptions(status);
create index if not exists subscriptions_end_date_idx on subscriptions(end_date);

alter table public.speaking_submissions
  add column if not exists deleted_at timestamp with time zone;


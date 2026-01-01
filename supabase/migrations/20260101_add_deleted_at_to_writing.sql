alter table public.writing_submissions
  add column if not exists deleted_at timestamp with time zone;


-- Add disabled flag to profiles
alter table public.profiles
  add column if not exists disabled boolean not null default false;


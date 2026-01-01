-- Add user_role enum and role column to profiles
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('user', 'admin');
  end if;
end$$;

alter table public.profiles
  add column if not exists role public.user_role not null default 'user';


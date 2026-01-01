-- Fix Foreign Keys to reference profiles instead of auth.users
-- This allows PostgREST to join with profiles table which is exposed

-- Drop old constraints
alter table public.conversations drop constraint if exists conversations_user_id_fkey;
alter table public.messages drop constraint if exists messages_sender_id_fkey;
alter table public.notifications drop constraint if exists notifications_user_id_fkey;

-- Add new constraints
alter table public.conversations
  add constraint conversations_user_id_fkey
  foreign key (user_id) references public.profiles(id)
  on delete cascade;

alter table public.messages
  add constraint messages_sender_id_fkey
  foreign key (sender_id) references public.profiles(id)
  on delete cascade;

alter table public.notifications
  add constraint notifications_user_id_fkey
  foreign key (user_id) references public.profiles(id)
  on delete cascade;

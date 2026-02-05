create table if not exists public.writing_questions (
  id uuid default gen_random_uuid() primary key,
  prompt text not null,
  created_by uuid references auth.users,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.speaking_questions (
  id uuid default gen_random_uuid() primary key,
  part text not null,
  title text,
  topic text,
  questions text[],
  bullets text[],
  created_by uuid references auth.users,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.writing_questions enable row level security;
alter table public.speaking_questions enable row level security;

create policy "Admins can manage writing questions" on public.writing_questions
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create policy "Admins can manage speaking questions" on public.speaking_questions
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

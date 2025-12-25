create table speaking_submissions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  transcript text not null,
  overall_band numeric not null,
  fluency numeric not null,
  pronunciation numeric not null,
  grammar numeric not null,
  vocabulary numeric not null,
  feedback jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table speaking_submissions enable row level security;

create policy "Users can insert their own speaking submissions"
  on speaking_submissions for insert
  with check (auth.uid() = user_id);

create policy "Users can view their own speaking submissions"
  on speaking_submissions for select
  using (auth.uid() = user_id);

-- Create index for rate limiting queries
create index speaking_submissions_user_id_created_at_idx on speaking_submissions (user_id, created_at);

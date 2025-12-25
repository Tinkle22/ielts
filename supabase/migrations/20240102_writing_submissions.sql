-- Create writing_submissions table
create table writing_submissions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  essay text not null,
  overall_band numeric not null,
  task_response numeric not null,
  coherence_cohesion numeric not null,
  lexical_resource numeric not null,
  grammar_accuracy numeric not null,
  feedback jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table writing_submissions enable row level security;

-- Policy: Users can insert their own submissions
create policy "Users can insert their own submissions"
  on writing_submissions for insert
  with check (auth.uid() = user_id);

-- Policy: Users can view their own submissions
create policy "Users can view their own submissions"
  on writing_submissions for select
  using (auth.uid() = user_id);

-- Create index for faster rate limiting checks
create index idx_writing_submissions_user_created 
  on writing_submissions(user_id, created_at);

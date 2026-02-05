create policy "Authenticated can read writing questions" on public.writing_questions
  for select using (auth.uid() is not null);

create policy "Authenticated can read speaking questions" on public.speaking_questions
  for select using (auth.uid() is not null);

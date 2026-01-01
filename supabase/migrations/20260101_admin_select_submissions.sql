-- Allow admins to select any writing submissions
create policy "Admins can view all writing submissions"
  on public.writing_submissions
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- Allow admins to view any speaking submissions
create policy "Admins can view all speaking submissions"
  on public.speaking_submissions
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );


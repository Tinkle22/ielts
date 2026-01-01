alter policy "Users can update own profile." on public.profiles
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id and role = 'user');


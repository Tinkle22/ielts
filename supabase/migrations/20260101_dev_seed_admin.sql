-- Dev seed: mark example.com emails as admin
update public.profiles
set role = 'admin'
where email like '%@example.com';


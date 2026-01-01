-- Promote earliest profile to admin as bootstrap
update public.profiles
set role = 'admin'
where id in (
  select id from public.profiles
  order by created_at asc
  limit 1
);


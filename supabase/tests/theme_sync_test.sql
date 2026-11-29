-- Test for 20261129000400_theme_sync.sql: the theme on the account. Run after
-- applying the migration; every notice should say PASS. Rolls back.
begin;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('7e0a0000-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'theme-a@example.com', '{}'),
  ('7e0b0000-0000-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'theme-b@example.com', '{}');
insert into public.user_settings (user_id) values
  ('7e0a0000-0000-4000-8000-00000000000a'), ('7e0b0000-0000-4000-8000-00000000000b')
on conflict (user_id) do nothing;

do $$
begin
  raise notice 'a new account has no theme (null, not the old ''dark''): %',
    case when (select theme from public.user_settings where user_id = '7e0a0000-0000-4000-8000-00000000000a') is null
         then 'PASS' else 'FAIL' end;
  raise notice 'no row is left with the never-chosen ''dark'': %',
    case when not exists (select 1 from public.user_settings where theme = 'dark') then 'PASS' else 'FAIL' end;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '7e0a0000-0000-4000-8000-00000000000a', true);

do $$
begin
  update public.user_settings set theme = 'paper' where user_id = '7e0a0000-0000-4000-8000-00000000000a';
  raise notice 'a cuber saves their theme: %',
    case when (select theme from public.user_settings where user_id = '7e0a0000-0000-4000-8000-00000000000a') = 'paper'
         then 'PASS' else 'FAIL' end;
end $$;

do $$
begin
  update public.user_settings set theme = 'neon' where user_id = '7e0a0000-0000-4000-8000-00000000000a';
  raise notice 'an unknown theme is refused: FAIL';
exception when check_violation then
  raise notice 'an unknown theme is refused: PASS';
end $$;

do $$
declare n int;
begin
  update public.user_settings set theme = 'slate' where user_id = '7e0b0000-0000-4000-8000-00000000000b';
  get diagnostics n = row_count;
  raise notice 'nobody else''s theme can be changed: %', case when n = 0 then 'PASS' else 'FAIL' end;
end $$;

reset role;
rollback;

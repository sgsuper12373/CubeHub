-- Test for 20261129000100_feedback.sql: beta feedback notes. Run after applying
-- the migration (`supabase db query --linked -f supabase/tests/feedback_test.sql`
-- or the SQL editor); every notice should say PASS. Rolls back.
begin;

do $$
begin
  if not exists (select 1 from pg_proc where proname = 'submit_feedback') then
    raise exception 'Apply supabase/migrations/20261129000100_feedback.sql first, then run this test.';
  end if;
end $$;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('fb0a0000-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'fb-a@example.com', '{}'),
  ('fb0d0000-0000-4000-8000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'fb-admin@example.com', '{}');
update public.profiles set is_admin = true where id = 'fb0d0000-0000-4000-8000-00000000000d';

-- ── A, signed in ──
set local role authenticated;
select set_config('request.jwt.claim.sub', 'fb0a0000-0000-4000-8000-00000000000a', true);

do $$
begin
  perform public.submit_feedback('  The timer is great  ', '/timer', 'Mozilla/5.0 test');
  raise notice 'a signed-in note is accepted: PASS';
exception when others then
  raise notice 'a signed-in note is accepted: FAIL (%)', sqlerrm;
end $$;

do $$
begin
  raise notice 'a cuber reads no notes, not even their own: %',
    case when (select count(*) from public.feedback) = 0 then 'PASS' else 'FAIL' end;
end $$;

do $$
begin
  insert into public.feedback (message) values ('direct');
  raise notice 'no direct insert: FAIL';
exception when insufficient_privilege then
  raise notice 'no direct insert: PASS';
end $$;

do $$
begin
  perform public.submit_feedback('   ');
  raise notice 'an empty note is refused: FAIL';
exception when sqlstate '22023' then
  raise notice 'an empty note is refused: PASS';
end $$;

do $$
begin
  perform public.submit_feedback(repeat('x', 2001));
  raise notice 'a note over 2,000 characters is refused: FAIL';
exception when sqlstate '22023' then
  raise notice 'a note over 2,000 characters is refused: PASS';
end $$;

do $$
begin
  for i in 1..4 loop perform public.submit_feedback('note ' || i); end loop;
  perform public.submit_feedback('sixth');
  raise notice 'the sixth note in a day is refused: FAIL';
exception when sqlstate 'P0001' then
  raise notice 'the sixth note in a day is refused: PASS';
end $$;

-- ── Guests ──
reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);

do $$
begin
  perform public.submit_feedback('guest note', '/', 'ua', repeat('a', 64));
  raise notice 'a guest note with a sender hash is accepted: PASS';
exception when others then
  raise notice 'a guest note with a sender hash is accepted: FAIL (%)', sqlerrm;
end $$;

do $$
begin
  perform public.submit_feedback('guest note', '/', 'ua', null);
  raise notice 'a guest note without a sender hash is refused: FAIL';
exception when sqlstate '22023' then
  raise notice 'a guest note without a sender hash is refused: PASS';
end $$;

do $$
begin
  for i in 1..4 loop perform public.submit_feedback('g' || i, '/', 'ua', repeat('a', 64)); end loop;
  perform public.submit_feedback('g6', '/', 'ua', repeat('a', 64));
  raise notice 'the sixth guest note from one sender is refused: FAIL';
exception when sqlstate 'P0001' then
  raise notice 'the sixth guest note from one sender is refused: PASS';
end $$;

do $$
begin
  perform public.submit_feedback('other sender', '/', 'ua', repeat('b', 64));
  raise notice 'another guest sender still can: PASS';
exception when others then
  raise notice 'another guest sender still can: FAIL (%)', sqlerrm;
end $$;

-- A refused note rolls its do block back, so each "sixth" check above leaves
-- only the notes sent before it: one signed-in, two guest.

-- ── Admin ──
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'fb0d0000-0000-4000-8000-00000000000d', true);

do $$
begin
  raise notice 'an admin reads the notes, trimmed, guests without a user: %',
    case when (select count(*) from public.feedback where message = 'The timer is great') = 1
          and (select count(*) from public.feedback where user_id is null) = 2
         then 'PASS' else 'FAIL' end;
  update public.feedback set handled_at = now() where message = 'The timer is great';
  raise notice 'an admin marks a note handled: %',
    case when (select handled_at is not null from public.feedback where message = 'The timer is great') then 'PASS' else 'FAIL' end;
end $$;

reset role;
rollback;

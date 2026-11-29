-- Test for 20261129000000_daily_friends.sql: the daily scramble's Friends tab.
-- Run after applying the migration (`supabase db query --linked -f
-- supabase/tests/daily_friends_test.sql` or the SQL editor); every notice
-- should say PASS. Rolls back, so it's safe on production.
--
--   A follows B (accepted), C is a stranger, D blocked A after A followed,
--   E is private and A's request is still pending.
begin;

do $$
begin
  if not exists (select 1 from pg_proc where proname = 'get_daily_friends_board') then
    raise exception 'Apply supabase/migrations/20261129000000_daily_friends.sql first, then run this test.';
  end if;
end $$;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('df0a0000-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'df-a@example.com', '{}'),
  ('df0b0000-0000-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'df-b@example.com', '{}'),
  ('df0c0000-0000-4000-8000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'df-c@example.com', '{}'),
  ('df0d0000-0000-4000-8000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'df-d@example.com', '{}'),
  ('df0e0000-0000-4000-8000-00000000000e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'df-e@example.com', '{}');

update public.profiles set is_public = true  where id in (
  'df0a0000-0000-4000-8000-00000000000a', 'df0b0000-0000-4000-8000-00000000000b',
  'df0c0000-0000-4000-8000-00000000000c', 'df0d0000-0000-4000-8000-00000000000d');
update public.profiles set is_public = false where id = 'df0e0000-0000-4000-8000-00000000000e';

insert into public.daily_scrambles (day, scramble) values (public.ist_today(), 'R U R'' U''')
on conflict (day) do nothing;

-- Results straight into the table (as the owner), so the window rules don't matter here.
insert into public.daily_results (day, user_id, time_ms, penalty) values
  (public.ist_today(), 'df0a0000-0000-4000-8000-00000000000a', 13000, 'none'),
  (public.ist_today(), 'df0b0000-0000-4000-8000-00000000000b', 12000, 'plus2'),
  (public.ist_today(), 'df0c0000-0000-4000-8000-00000000000c',  9000, 'none'),
  (public.ist_today(), 'df0d0000-0000-4000-8000-00000000000d',  8000, 'none'),
  (public.ist_today(), 'df0e0000-0000-4000-8000-00000000000e',  7000, 'none');

insert into public.user_follows (follower_id, following_id, status) values
  ('df0a0000-0000-4000-8000-00000000000a', 'df0b0000-0000-4000-8000-00000000000b', 'accepted'),
  ('df0a0000-0000-4000-8000-00000000000a', 'df0d0000-0000-4000-8000-00000000000d', 'accepted'),
  ('df0a0000-0000-4000-8000-00000000000a', 'df0e0000-0000-4000-8000-00000000000e', 'pending');
-- D blocks A after A followed (the block removes the follow).
insert into public.user_blocks (blocker_id, blocked_id) values
  ('df0d0000-0000-4000-8000-00000000000d', 'df0a0000-0000-4000-8000-00000000000a');

-- ── As A ──
set local role authenticated;
select set_config('request.jwt.claim.sub', 'df0a0000-0000-4000-8000-00000000000a', true);

do $$
declare ids uuid[];
begin
  select array_agg(user_id order by ord) into ids
  from (select user_id, row_number() over () as ord from public.get_daily_friends_board(public.ist_today())) t;

  raise notice 'A sees exactly A and B: %',
    case when ids = array['df0a0000-0000-4000-8000-00000000000a', 'df0b0000-0000-4000-8000-00000000000b']::uuid[]
              or ids = array['df0b0000-0000-4000-8000-00000000000b', 'df0a0000-0000-4000-8000-00000000000a']::uuid[]
         then 'PASS' else 'FAIL (' || coalesce(array_to_string(ids, ','), 'none') || ')' end;
  raise notice 'ranked with +2 applied (A 13.00 before B 12.00+2): %',
    case when ids[1] = 'df0a0000-0000-4000-8000-00000000000a' then 'PASS' else 'FAIL' end;
  raise notice 'a stranger is not on it: %',
    case when not ('df0c0000-0000-4000-8000-00000000000c' = any(ids)) then 'PASS' else 'FAIL' end;
  raise notice 'someone who blocked A is not on it: %',
    case when not ('df0d0000-0000-4000-8000-00000000000d' = any(ids)) then 'PASS' else 'FAIL' end;
  raise notice 'a private profile with a pending request is not on it: %',
    case when not ('df0e0000-0000-4000-8000-00000000000e' = any(ids)) then 'PASS' else 'FAIL' end;
  raise notice 'is_me marks A: %',
    case when (select is_me from public.get_daily_friends_board(public.ist_today())
               where user_id = 'df0a0000-0000-4000-8000-00000000000a') then 'PASS' else 'FAIL' end;
end $$;

-- ── As C: only C (follows nobody) ──
select set_config('request.jwt.claim.sub', 'df0c0000-0000-4000-8000-00000000000c', true);
do $$
begin
  raise notice 'someone who follows nobody sees only themselves: %',
    case when (select array_agg(user_id) from public.get_daily_friends_board(public.ist_today()))
              = array['df0c0000-0000-4000-8000-00000000000c']::uuid[] then 'PASS' else 'FAIL' end;
end $$;

-- ── Anon ──
reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  perform public.get_daily_friends_board(public.ist_today());
  raise notice 'anon cannot call it: FAIL';
exception when insufficient_privilege then
  raise notice 'anon cannot call it: PASS';
end $$;

reset role;
rollback;

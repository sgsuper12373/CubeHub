-- Test for 20261129000200_admin_reports.sql: the admin report queue. Run after
-- applying the migration (`supabase db query --linked -f
-- supabase/tests/admin_reports_test.sql` or the SQL editor); every notice
-- should say PASS. Rolls back, so it's safe on production.
--
--   O owns a public club, M is a member who posts, R reports, X is the admin.
begin;

do $$
begin
  if not exists (select 1 from pg_proc where proname = 'admin_list_reports') then
    raise exception 'Apply supabase/migrations/20261129000200_admin_reports.sql first, then run this test.';
  end if;
end $$;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('ad0f0000-0000-4000-8000-00000000000f', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ar-owner@example.com', '{}'),
  ('ad0e0000-0000-4000-8000-00000000000e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ar-member@example.com', '{}'),
  ('ad0a0000-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ar-reporter@example.com', '{}'),
  ('ad0d0000-0000-4000-8000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ar-admin@example.com', '{}');
update public.profiles set is_public = true where id::text like 'ad0%';
update public.profiles set is_admin = true where id = 'ad0d0000-0000-4000-8000-00000000000d';

-- The club, its members, a post and a comment, made as the table owner.
insert into public.clubs (id, name, slug, created_by, is_public)
values ('ad0c0000-0000-4000-8000-00000000000c', 'Admintest Club', 'admintest-club', 'ad0f0000-0000-4000-8000-00000000000f', true);
insert into public.club_members (club_id, user_id, role) values
  ('ad0c0000-0000-4000-8000-00000000000c', 'ad0f0000-0000-4000-8000-00000000000f', 'owner'),
  ('ad0c0000-0000-4000-8000-00000000000c', 'ad0e0000-0000-4000-8000-00000000000e', 'member'),
  ('ad0c0000-0000-4000-8000-00000000000c', 'ad0a0000-0000-4000-8000-00000000000a', 'member');
insert into public.club_posts (id, club_id, author_id, kind, body) values
  ('ad010000-0000-4000-8000-000000000001', 'ad0c0000-0000-4000-8000-00000000000c', 'ad0e0000-0000-4000-8000-00000000000e', 'text', 'Buy followers here');
insert into public.club_post_comments (id, post_id, author_id, body) values
  ('ad020000-0000-4000-8000-000000000002', 'ad010000-0000-4000-8000-000000000001', 'ad0e0000-0000-4000-8000-00000000000e', 'spam spam');

-- R reports the post, the comment and M's profile.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'ad0a0000-0000-4000-8000-00000000000a', true);
insert into public.club_reports (reporter_id, post_id, reason) values ('ad0a0000-0000-4000-8000-00000000000a', 'ad010000-0000-4000-8000-000000000001', 'spam');
insert into public.club_reports (reporter_id, comment_id, reason) values ('ad0a0000-0000-4000-8000-00000000000a', 'ad020000-0000-4000-8000-000000000002', 'spam');
insert into public.profile_reports (reporter_id, reported_id, reason, note) values ('ad0a0000-0000-4000-8000-00000000000a', 'ad0e0000-0000-4000-8000-00000000000e', 'spam', 'sells followers');

-- ── Not an admin ──
do $$
begin
  perform public.admin_list_reports(true);
  raise notice 'a non-admin cannot list reports: FAIL';
exception when insufficient_privilege then
  raise notice 'a non-admin cannot list reports: PASS';
end $$;

do $$
begin
  perform public.admin_set_hidden('ad010000-0000-4000-8000-000000000001', null, true);
  raise notice 'a non-admin cannot hide a post: FAIL';
exception when insufficient_privilege then
  raise notice 'a non-admin cannot hide a post: PASS';
end $$;

do $$
begin
  perform public.admin_make_private('ad0e0000-0000-4000-8000-00000000000e');
  raise notice 'a non-admin cannot make a profile private: FAIL';
exception when insufficient_privilege then
  raise notice 'a non-admin cannot make a profile private: PASS';
end $$;

-- ── The admin ──
select set_config('request.jwt.claim.sub', 'ad0d0000-0000-4000-8000-00000000000d', true);

do $$
declare
  kinds text;
begin
  select string_agg(kind, ',' order by kind) into kinds
  from public.admin_list_reports(true) where target_user_id = 'ad0e0000-0000-4000-8000-00000000000e';
  raise notice 'the queue lists the post, comment and profile reports: %',
    case when kinds = 'comment,post,profile' then 'PASS' else 'FAIL (' || coalesce(kinds, 'none') || ')' end;
  raise notice 'with the author, club and an excerpt: %',
    case when (select target_username is not null and club_slug = 'admintest-club' and excerpt = 'Buy followers here'
               from public.admin_list_reports(true) where post_id = 'ad010000-0000-4000-8000-000000000001' and kind = 'post')
         then 'PASS' else 'FAIL' end;
end $$;

select public.admin_set_hidden('ad010000-0000-4000-8000-000000000001', null, true);
select public.admin_set_hidden(null, 'ad020000-0000-4000-8000-000000000002', true);

do $$
begin
  raise notice 'the admin still sees hidden content, marked hidden: %',
    case when (select count(*) from public.club_posts where id = 'ad010000-0000-4000-8000-000000000001') = 1
          and (select hidden from public.admin_list_reports(true) where kind = 'post'
               and post_id = 'ad010000-0000-4000-8000-000000000001')
         then 'PASS' else 'FAIL' end;
end $$;

-- ── Others after hiding ──
select set_config('request.jwt.claim.sub', 'ad0a0000-0000-4000-8000-00000000000a', true);
do $$
begin
  raise notice 'a member no longer sees the hidden post or comment: %',
    case when (select count(*) from public.club_posts where id = 'ad010000-0000-4000-8000-000000000001') = 0
          and (select count(*) from public.club_post_comments where id = 'ad020000-0000-4000-8000-000000000002') = 0
         then 'PASS' else 'FAIL' end;
end $$;

select set_config('request.jwt.claim.sub', 'ad0e0000-0000-4000-8000-00000000000e', true);
do $$
begin
  raise notice 'its author doesn''t either: %',
    case when (select count(*) from public.club_posts where id = 'ad010000-0000-4000-8000-000000000001') = 0
         then 'PASS' else 'FAIL' end;
end $$;

do $$
begin
  update public.club_posts set hidden_at = null where id = 'ad010000-0000-4000-8000-000000000001';
  raise notice 'the author cannot unhide it: FAIL';
exception when insufficient_privilege then
  raise notice 'the author cannot unhide it: PASS';
end $$;

-- ── Make private, ban, resolve ──
select set_config('request.jwt.claim.sub', 'ad0d0000-0000-4000-8000-00000000000d', true);
select public.admin_make_private('ad0e0000-0000-4000-8000-00000000000e');
select public.admin_ban_from_club('ad0c0000-0000-4000-8000-00000000000c', 'ad0e0000-0000-4000-8000-00000000000e');

do $$
begin
  perform public.admin_ban_from_club('ad0c0000-0000-4000-8000-00000000000c', 'ad0f0000-0000-4000-8000-00000000000f');
  raise notice 'the club''s owner cannot be banned: FAIL';
exception when sqlstate 'P0001' then
  raise notice 'the club''s owner cannot be banned: PASS';
end $$;

do $$
declare v_id uuid;
begin
  select id into v_id from public.admin_list_reports(true) where kind = 'profile'
    and target_user_id = 'ad0e0000-0000-4000-8000-00000000000e';
  perform public.admin_resolve_report('profile', v_id, 'reviewed');
  raise notice 'a resolved report leaves the open queue and records who: %',
    case when not exists (select 1 from public.admin_list_reports(true) where id = v_id)
          and exists (select 1 from public.admin_list_reports(false) where id = v_id and handled_at is not null)
          and (select handled_by from public.profile_reports where id = v_id) = 'ad0d0000-0000-4000-8000-00000000000d'
         then 'PASS' else 'FAIL' end;
end $$;

reset role;
do $$
begin
  raise notice 'the profile is private and M is banned from the club: %',
    case when not (select is_public from public.profiles where id = 'ad0e0000-0000-4000-8000-00000000000e')
          and exists (select 1 from public.club_bans where club_id = 'ad0c0000-0000-4000-8000-00000000000c'
                      and user_id = 'ad0e0000-0000-4000-8000-00000000000e')
          and not exists (select 1 from public.club_members where club_id = 'ad0c0000-0000-4000-8000-00000000000c'
                          and user_id = 'ad0e0000-0000-4000-8000-00000000000e')
         then 'PASS' else 'FAIL' end;
end $$;

rollback;

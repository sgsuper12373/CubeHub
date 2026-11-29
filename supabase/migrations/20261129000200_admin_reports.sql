-- The admin report queue (docs/batch-plan-2026-11-29.md → W1 step 5), at
-- /master-access/reports (unlinked). Admins see profile and club reports in
-- one list and act on them:
--   * dismiss, or mark reviewed (who and when is recorded);
--   * hide a reported club post or comment (hidden_at): hidden content is
--     invisible to everyone but admins, its author included;
--   * make a reported profile private;
--   * ban the author from the club the content is in.
--
-- Not applied yet: a file for the founder to apply (see founder-checklist.md).
-- Every function checks is_admin() itself, so calling one directly as anyone
-- else fails; the pages also sit behind requireAdmin().

-- ── 1. Who handled a report ────────────────────────────────────────────────
alter table public.profile_reports
  add column if not exists handled_by uuid references public.profiles(id) on delete set null,
  add column if not exists handled_at timestamptz;
alter table public.club_reports
  add column if not exists handled_by uuid references public.profiles(id) on delete set null,
  add column if not exists handled_at timestamptz;

-- Indexed, like every foreign key (20261129000300_fk_indexes.sql).
create index if not exists idx_profile_reports_handled_by on public.profile_reports (handled_by);
create index if not exists idx_club_reports_handled_by on public.club_reports (handled_by);

-- ── 2. Hidden club content ─────────────────────────────────────────────────
-- Not in the column grants (20261020000100_clubs.sql grants update on body,
-- alg, puzzle, setup and video_url only), so an author can't unhide.
alter table public.club_posts
  add column if not exists hidden_at timestamptz,
  add column if not exists hidden_by uuid references public.profiles(id) on delete set null;
alter table public.club_post_comments
  add column if not exists hidden_at timestamptz,
  add column if not exists hidden_by uuid references public.profiles(id) on delete set null;

create index if not exists idx_club_posts_hidden_by on public.club_posts (hidden_by);
create index if not exists idx_club_post_comments_hidden_by on public.club_post_comments (hidden_by);

-- The read policies and can_see_club_post() as in 20261020000100_clubs.sql,
-- plus "not hidden, unless you're an admin".
drop policy if exists club_posts_read on public.club_posts;
create policy club_posts_read on public.club_posts
  for select using (
    public.club_visible_to_me(club_id)
    and not public.is_blocked_between((select auth.uid()), author_id)
    and (hidden_at is null or public.is_admin())
  );

drop policy if exists club_comments_read on public.club_post_comments;
create policy club_comments_read on public.club_post_comments
  for select using (
    public.can_see_club_post(post_id)
    and not public.is_blocked_between((select auth.uid()), author_id)
    and (hidden_at is null or public.is_admin())
  );

create or replace function public.can_see_club_post(p_post uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.club_posts p
    where p.id = p_post
      and public.club_visible_to_me(p.club_id)
      and not public.is_blocked_between((select auth.uid()), p.author_id)
      and (p.hidden_at is null or public.is_admin())
  );
$$;

-- ── 3. The queue ───────────────────────────────────────────────────────────
-- Both kinds of report in one list, newest first, with enough context to act
-- without opening the dashboard. `p_open`: true for open reports, false for
-- handled ones.
create or replace function public.admin_list_reports(p_open boolean default true)
returns table (
  kind            text,           -- 'profile' | 'club' | 'post' | 'comment'
  id              uuid,
  reason          text,
  note            text,
  status          text,
  created_at      timestamptz,
  handled_at      timestamptz,
  reporter        text,
  target_user_id  uuid,
  target_username text,
  target_public   boolean,
  club_id         uuid,
  club_slug       text,
  club_name       text,
  post_id         uuid,
  comment_id      uuid,
  excerpt         text,
  hidden          boolean
)
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only.' using errcode = '42501';
  end if;

  return query
  select * from (
    select 'profile'::text, r.id, r.reason, r.note, r.status, r.created_at, r.handled_at,
           rp.username, t.id, t.username, t.is_public,
           null::uuid, null::text, null::text, null::uuid, null::uuid,
           null::text, false
    from public.profile_reports r
    left join public.profiles rp on rp.id = r.reporter_id
    left join public.profiles t on t.id = r.reported_id
    where (r.status = 'open') = p_open

    union all

    select case when r.comment_id is not null then 'comment'
                when r.post_id is not null then 'post' else 'club' end,
           r.id, r.reason, r.note, r.status, r.created_at, r.handled_at,
           rp.username,
           coalesce(cm.author_id, po.author_id, ow.user_id),
           au.username, au.is_public,
           cl.id, cl.slug, cl.name, po.id, cm.id,
           left(coalesce(cm.body, po.body, po.alg, po.video_url, cl.description, ''), 280),
           coalesce(cm.hidden_at, po.hidden_at) is not null
    from public.club_reports r
    left join public.profiles rp on rp.id = r.reporter_id
    left join public.clubs cl on cl.id = r.club_id
    left join public.club_posts po on po.id = r.post_id
    left join public.club_post_comments cm on cm.id = r.comment_id
    left join public.club_members ow on ow.club_id = cl.id and ow.role = 'owner'
    left join public.profiles au on au.id = coalesce(cm.author_id, po.author_id, ow.user_id)
    where (r.status = 'open') = p_open
  ) q
  order by 6 desc
  limit 200;
end;
$$;

-- Close a report: 'reviewed' (acted on) or 'dismissed' (nothing wrong).
-- 'open' reopens it.
create or replace function public.admin_resolve_report(p_kind text, p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if not public.is_admin() then
    raise exception 'Admins only.' using errcode = '42501';
  end if;
  if p_status not in ('open', 'reviewed', 'dismissed') then
    raise exception 'bad status' using errcode = '22023';
  end if;
  if p_kind = 'profile' then
    update public.profile_reports
       set status = p_status,
           handled_by = case when p_status = 'open' then null else v_me end,
           handled_at = case when p_status = 'open' then null else now() end
     where id = p_id;
  elsif p_kind in ('club', 'post', 'comment') then
    update public.club_reports
       set status = p_status,
           handled_by = case when p_status = 'open' then null else v_me end,
           handled_at = case when p_status = 'open' then null else now() end
     where id = p_id;
  else
    raise exception 'bad kind' using errcode = '22023';
  end if;
  if not found then
    raise exception 'Report not found.' using errcode = 'P0002';
  end if;
end;
$$;

-- Hide (or show again) a club post or comment.
create or replace function public.admin_set_hidden(p_post uuid, p_comment uuid, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if not public.is_admin() then
    raise exception 'Admins only.' using errcode = '42501';
  end if;
  if p_comment is not null then
    update public.club_post_comments
       set hidden_at = case when p_hidden then now() end,
           hidden_by = case when p_hidden then v_me end
     where id = p_comment;
  elsif p_post is not null then
    update public.club_posts
       set hidden_at = case when p_hidden then now() end,
           hidden_by = case when p_hidden then v_me end
     where id = p_post;
  else
    raise exception 'Nothing to hide.' using errcode = '22023';
  end if;
  if not found then
    raise exception 'Not found.' using errcode = 'P0002';
  end if;
end;
$$;

-- Make a profile private (its owner can make it public again in Settings).
create or replace function public.admin_make_private(p_user uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only.' using errcode = '42501';
  end if;
  update public.profiles set is_public = false where id = p_user;
  if not found then
    raise exception 'Not found.' using errcode = 'P0002';
  end if;
end;
$$;

-- Remove someone from a club and stop them rejoining, like the owner's ban.
-- Never the club's owner.
create or replace function public.admin_ban_from_club(p_club uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only.' using errcode = '42501';
  end if;
  if public.club_role_of(p_club, p_user) = 'owner' then
    raise exception 'That''s the club''s owner.' using errcode = 'P0001', hint = 'owner';
  end if;
  delete from public.club_members m where m.club_id = p_club and m.user_id = p_user;
  insert into public.club_bans (club_id, user_id, banned_by) values (p_club, p_user, (select auth.uid()))
  on conflict do nothing;
  delete from public.club_join_requests r where r.club_id = p_club and r.user_id = p_user;
end;
$$;

-- Beta feedback for the same pages (20261129000100_feedback.sql): newest first.
create or replace function public.admin_list_feedback(p_open boolean default true)
returns table (id bigint, message text, page text, user_agent text, username text, created_at timestamptz, handled_at timestamptz)
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only.' using errcode = '42501';
  end if;
  return query
  select f.id, f.message, f.page, f.user_agent, p.username, f.created_at, f.handled_at
  from public.feedback f
  left join public.profiles p on p.id = f.user_id
  where (f.handled_at is null) = p_open
  order by f.created_at desc
  limit 200;
end;
$$;

revoke all on function public.admin_list_reports(boolean)            from public, anon;
revoke all on function public.admin_resolve_report(text, uuid, text) from public, anon;
revoke all on function public.admin_set_hidden(uuid, uuid, boolean)  from public, anon;
revoke all on function public.admin_make_private(uuid)               from public, anon;
revoke all on function public.admin_ban_from_club(uuid, uuid)        from public, anon;
revoke all on function public.admin_list_feedback(boolean)           from public, anon;
grant execute on function public.admin_list_reports(boolean)            to authenticated;
grant execute on function public.admin_resolve_report(text, uuid, text) to authenticated;
grant execute on function public.admin_set_hidden(uuid, uuid, boolean)  to authenticated;
grant execute on function public.admin_make_private(uuid)               to authenticated;
grant execute on function public.admin_ban_from_club(uuid, uuid)        to authenticated;
grant execute on function public.admin_list_feedback(boolean)           to authenticated;

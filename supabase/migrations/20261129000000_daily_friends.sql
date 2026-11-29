-- The daily scramble's Friends tab (docs/batch-plan-2026-11-29.md → W3 step 2):
-- the day's results from you and the people you follow (accepted follows only),
-- ranked like the main board. Blocks and private profiles are respected through
-- profile_visible(), the same check the Friends PB leaderboard uses.
--
-- Not applied yet: a file for the founder to apply (see founder-checklist.md).
-- Until it is, the app falls back to "Friends needs an update" and the
-- Everyone tab keeps working.

create or replace function public.get_daily_friends_board(p_day date)
returns table (
  user_id uuid, username text, display_name text,
  time_ms integer, penalty text, effective_ms integer, is_me boolean
)
language sql
stable
security definer
set search_path to ''
as $$
  with circle as (
    select (select auth.uid()) as id
    union
    select f.following_id from public.user_follows f
    where f.follower_id = (select auth.uid()) and f.status = 'accepted'
  )
  select p.id, p.username, p.display_name, r.time_ms, r.penalty, r.effective_ms,
         p.id = (select auth.uid())
  from circle c
  join public.profiles p on p.id = c.id
  join public.daily_results r on r.user_id = p.id and r.day = p_day
  where (select auth.uid()) is not null
    and public.profile_visible(p.id)
  -- Ranked times first, DNFs after them.
  order by r.effective_ms nulls last, r.created_at
  limit 200;
$$;

revoke all on function public.get_daily_friends_board(date) from public, anon;
grant execute on function public.get_daily_friends_board(date) to authenticated;

comment on function public.get_daily_friends_board(date) is
  'The daily results of the caller and the people they follow (accepted), ranked; DNFs last.';

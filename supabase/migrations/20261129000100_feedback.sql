-- Beta feedback (docs/batch-plan-2026-11-29.md → W1 step 4): a note from
-- the Feedback button, with the page and device it was sent from.
--
-- Not applied yet: a file for the founder to apply (see founder-checklist.md).
--
-- Like the waitlist, nobody reads this through the API: RLS is on with no
-- policies and no table privileges. Notes go in through submit_feedback()
-- only, which enforces the limits:
--   * 1 to 2,000 characters;
--   * 5 a day per signed-in cuber;
--   * 5 a day per hashed IP for guests (the server action hashes the IP with
--     the day, so the raw address is never stored), and 200 a day for all
--     guests together, since anyone can call the function with any hash.
-- Admins read them (is_admin()), in the dashboard or the admin queue.

create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  user_id    uuid references public.profiles(id) on delete set null,
  page       text not null default '' check (char_length(page) <= 300),
  message    text not null check (char_length(message) between 1 and 2000),
  user_agent text not null default '' check (char_length(user_agent) <= 400),
  ip_hash    text check (ip_hash is null or ip_hash ~ '^[0-9a-f]{64}$'),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists feedback_user_day on public.feedback (user_id, created_at) where user_id is not null;
create index if not exists feedback_guest_day on public.feedback (ip_hash, created_at) where user_id is null;
create index if not exists feedback_created on public.feedback (created_at desc);

alter table public.feedback enable row level security;
revoke all on table public.feedback from anon, authenticated;

drop policy if exists feedback_admin_read on public.feedback;
create policy feedback_admin_read on public.feedback for select using (public.is_admin());
drop policy if exists feedback_admin_update on public.feedback;
create policy feedback_admin_update on public.feedback
  for update using (public.is_admin()) with check (public.is_admin());
grant select, update (handled_at) on public.feedback to authenticated;

create or replace function public.submit_feedback(
  p_message text, p_page text default '', p_user_agent text default '', p_ip_hash text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user    uuid := (select auth.uid());
  v_message text := trim(coalesce(p_message, ''));
begin
  if char_length(v_message) < 1 or char_length(v_message) > 2000 then
    raise exception 'Feedback must be 1 to 2,000 characters.' using errcode = '22023', hint = 'too_long';
  end if;

  if v_user is not null then
    if (select count(*) from public.feedback
        where user_id = v_user and created_at > now() - interval '1 day') >= 5 then
      raise exception 'You''ve sent 5 notes today. Thanks! Try again tomorrow.'
        using errcode = 'P0001', hint = 'rate_limited';
    end if;
  else
    if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
      raise exception 'Missing sender.' using errcode = '22023', hint = 'bad_sender';
    end if;
    if (select count(*) from public.feedback
        where user_id is null and ip_hash = p_ip_hash and created_at > now() - interval '1 day') >= 5
       or (select count(*) from public.feedback
           where user_id is null and created_at > now() - interval '1 day') >= 200 then
      raise exception 'Too many notes today. Thanks! Try again tomorrow.'
        using errcode = 'P0001', hint = 'rate_limited';
    end if;
  end if;

  insert into public.feedback (user_id, page, message, user_agent, ip_hash)
  values (
    v_user,
    left(coalesce(p_page, ''), 300),
    v_message,
    left(coalesce(p_user_agent, ''), 400),
    case when v_user is null then p_ip_hash end
  );
end;
$$;

revoke all on function public.submit_feedback(text, text, text, text) from public;
grant execute on function public.submit_feedback(text, text, text, text) to anon, authenticated;

comment on table public.feedback is 'Beta feedback notes. No API read except admins; insert via submit_feedback().';

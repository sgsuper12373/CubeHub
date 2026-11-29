-- Indexes for the foreign keys that have none (docs/batch-plan-2026-11-29.md → W6).
--
-- Not applied yet: a file for the founder to apply (see founder-checklist.md).
--
-- Without an index on the referencing column, deleting or updating the parent
-- row (a profile, a solve, an algorithm, a club post) scans the whole child
-- table, and so does any join that filters on the column. The list comes from
-- the catalogue of a database with every migration applied (single-column
-- foreign keys whose column isn't the first column of any index): 25 of
-- them. The Supabase performance advisor counted 16 on the live project in
-- November; the difference is tables it skips or that were empty there. A
-- missing index is cheap to add now, while every table is small.
--
-- Plain `create index`, not `concurrently`: Supabase runs each migration in a
-- transaction, where `concurrently` isn't allowed, and the tables are small
-- enough before the beta that the brief lock doesn't matter. For a big table
-- later, run `create index concurrently …` by hand in the SQL editor instead.
--
-- Unused indexes are listed in docs/database.md and deliberately not dropped:
-- before the beta, "unused" mostly means "no traffic yet".

create index if not exists idx_personal_bests_solve_id on public.personal_bests (solve_id);
create index if not exists idx_algorithms_submitted_by on public.algorithms (submitted_by);
create index if not exists idx_user_algorithm_bookmarks_algorithm_id on public.user_algorithm_bookmarks (algorithm_id);
create index if not exists idx_user_tutorial_progress_step_id on public.user_tutorial_progress (step_id);
create index if not exists idx_matches_winner_id on public.matches (winner_id);
create index if not exists idx_match_games_player1_solve_id on public.match_games (player1_solve_id);
create index if not exists idx_match_games_player2_solve_id on public.match_games (player2_solve_id);
create index if not exists idx_match_games_winner_id on public.match_games (winner_id);
create index if not exists idx_elo_history_match_id on public.elo_history (match_id);
create index if not exists idx_clubs_created_by on public.clubs (created_by);
create index if not exists idx_club_join_requests_reviewed_by on public.club_join_requests (reviewed_by);
create index if not exists idx_club_join_requests_user_id on public.club_join_requests (user_id);
create index if not exists idx_user_achievements_achievement_id on public.user_achievements (achievement_id);
create index if not exists idx_drill_attempts_algorithm_id on public.drill_attempts (algorithm_id);
create index if not exists idx_drill_state_algorithm_id on public.drill_state (algorithm_id);
create index if not exists idx_profile_reports_reported_id on public.profile_reports (reported_id);
create index if not exists idx_profile_reports_reporter_id on public.profile_reports (reporter_id);
create index if not exists idx_club_bans_banned_by on public.club_bans (banned_by);
create index if not exists idx_club_bans_user_id on public.club_bans (user_id);
create index if not exists idx_club_invites_created_by on public.club_invites (created_by);
create index if not exists idx_club_posts_pinned_by on public.club_posts (pinned_by);
create index if not exists idx_club_reports_club_id on public.club_reports (club_id);
create index if not exists idx_club_reports_comment_id on public.club_reports (comment_id);
create index if not exists idx_club_reports_post_id on public.club_reports (post_id);
create index if not exists idx_club_reports_reporter_id on public.club_reports (reporter_id);

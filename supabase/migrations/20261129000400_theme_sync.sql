-- The theme follows the account across devices (docs/batch-plan-2026-11-29.md → W4).
--
-- Not applied yet: a file for the founder to apply (see founder-checklist.md).
--
-- `user_settings.theme` has been in the baseline since July, `not null default
-- 'dark'`, and nothing ever wrote it, so every row says 'dark' without anyone
-- having chosen it. It becomes nullable with no default: null means "never
-- chosen on any device", and the browser's cookie stays in charge. The app
-- already ignores the old 'dark' value, so it works before this is applied.
alter table public.user_settings alter column theme drop default;
alter table public.user_settings alter column theme drop not null;
update public.user_settings set theme = null where theme is not null and theme not in ('slate', 'paper', 'system');

alter table public.user_settings drop constraint if exists user_settings_theme_check;
alter table public.user_settings add constraint user_settings_theme_check
  check (theme is null or theme in ('slate', 'paper', 'system'));

comment on column public.user_settings.theme is
  'The cuber''s theme choice (slate, paper or system), synced across devices; null = never chosen. The cubehub-theme cookie is the fast path.';

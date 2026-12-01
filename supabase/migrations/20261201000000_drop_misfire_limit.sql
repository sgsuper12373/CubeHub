-- Drop the old misfire floor again (2026-12-01).
--
-- 20261021000000_misstops.sql dropped `misfire_limit_ms` when mis-stop flags
-- replaced the fixed time floor. 20261126000100_bld_memo.sql recreated it by
-- mistake while adding '333bf' to the limits. Nothing calls it: solves are
-- left out only by `excluded` (see `solve_counts()`), and the BLD limit that
-- matters lives in `misstop_limit_ms`, which keeps its '333bf' entry.
--
-- Apply with `supabase db push`, then run supabase/tests/misstop_test.sql and
-- expect every row to be PASS ("the old floor is gone" was the one FAIL).

drop function if exists public.misfire_limit_ms(public.puzzle_type);

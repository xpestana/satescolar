-- Close the public EXECUTE grant on internal balance functions (security findings S1 and S2,
-- docs/PENDIENTES.md §0).
--
-- These functions are SECURITY DEFINER and owned by postgres, which has BYPASSRLS: they read and
-- write any school's rows and check nothing about the caller. Postgres grants EXECUTE to PUBLIC by
-- default and every function in `public` is exposed as /rest/v1/rpc/<name>, so anyone holding the
-- anon key (it ships in the frontend) could call them:
--
--   S1  retire_student_plan_balances deletes a student's unpaid balances and marks partial ones as
--       paid; a representative knows every id it needs for their own child. The other three
--       rewrite or seed balances, and populate_default_primary_indicators seeds a school's areas.
--   S2  _moroso_balance_lines returns every student's debt for any school (no guard) and runs
--       rebuild_student_concept_balances_for_active_year(), a write across all schools that any
--       authenticated user could also trigger directly.
--
-- Nothing calls them as a user: the app and the Edge Functions never call them, no RLS policy uses
-- them, and their only callers are SECURITY DEFINER functions owned by postgres (triggers, the
-- get_delinquent_* / get_*_balances_for_family RPCs, create_default_form_fields) that run with the
-- owner's privileges. pg_cron runs as postgres. The send-delinquency-reminders Edge Function calls
-- the rebuild with the service_role key, which keeps its explicit grant.
--
-- REVOKE is idempotent. Any later migration that DROPs and re-CREATEs one of these functions gets
-- the PUBLIC default back: repeat this REVOKE there (see docs/desc/CONVENTIONS.md).

-- S1: functions that write balances or seed school data.
REVOKE ALL ON FUNCTION public.retire_student_plan_balances(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_unpaid_balances_for_plan_concept(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_missing_student_concept_balances_for_assignment(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_missing_student_concept_balances_for_plan_concept(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.populate_default_primary_indicators(uuid)
  FROM PUBLIC, anon, authenticated;

-- S2: unguarded delinquency lines and the global balance rebuild.
REVOKE ALL ON FUNCTION public._moroso_balance_lines(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_student_concept_balances_for_active_year()
  FROM PUBLIC, anon, authenticated;

-- service_role (Edge Functions, maintenance) keeps access explicitly.
GRANT EXECUTE ON FUNCTION public.retire_student_plan_balances(uuid, uuid, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.sync_unpaid_balances_for_plan_concept(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_missing_student_concept_balances_for_assignment(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_missing_student_concept_balances_for_plan_concept(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.populate_default_primary_indicators(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public._moroso_balance_lines(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_student_concept_balances_for_active_year() TO service_role;

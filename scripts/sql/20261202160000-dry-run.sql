-- Dry run of 20261202160000_revoke_internal_balance_functions.sql against production.
-- Everything happens inside one DO block that ALWAYS ends with RAISE EXCEPTION, so the REVOKEs
-- and any balance row the rebuild inserts are rolled back. The exception message carries the
-- results: read it from the error, not from a result set.
--
-- Run: send the file through the Management API without the READ ONLY wrapper (it writes, then
-- rolls back). Needs explicit approval, like any write to production.
--
-- Expected message:
--   DRYRUN subuser_demo.get_delinquent_students=ok(N) rep_mlk.get_all_balances_for_family=ok(N)
--   rep_mlk.get_delinquent_balances_for_family=ok(N) authenticated.retire=denied
--   authenticated._moroso=denied authenticated.rebuild=denied anon._moroso=denied
DO $dryrun$
DECLARE
  report text := 'DRYRUN';
  n integer;
BEGIN
  -- 1. Apply the migration (same statements as the file).
  REVOKE ALL ON FUNCTION public.retire_student_plan_balances(uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
  REVOKE ALL ON FUNCTION public.sync_unpaid_balances_for_plan_concept(uuid) FROM PUBLIC, anon, authenticated;
  REVOKE ALL ON FUNCTION public.create_missing_student_concept_balances_for_assignment(uuid) FROM PUBLIC, anon, authenticated;
  REVOKE ALL ON FUNCTION public.create_missing_student_concept_balances_for_plan_concept(uuid) FROM PUBLIC, anon, authenticated;
  REVOKE ALL ON FUNCTION public.populate_default_primary_indicators(uuid) FROM PUBLIC, anon, authenticated;
  REVOKE ALL ON FUNCTION public._moroso_balance_lines(uuid, uuid) FROM PUBLIC, anon, authenticated;
  REVOKE ALL ON FUNCTION public.rebuild_student_concept_balances_for_active_year() FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public._moroso_balance_lines(uuid, uuid) TO service_role;
  GRANT EXECUTE ON FUNCTION public.rebuild_student_concept_balances_for_active_year() TO service_role;

  -- 2. Callers that must keep working: SECURITY DEFINER RPCs that call the revoked functions.
  -- Staff (demo sub-user) → Morosos.
  PERFORM set_config('request.jwt.claims', '{"sub":"709064e4-9a70-4de7-b01f-0403f02acedd","role":"authenticated"}', true);
  EXECUTE 'set local role authenticated';
  SELECT count(*) INTO n FROM public.get_delinquent_students(
    'd743589d-6a26-474e-8cad-873909885851', '83f2890a-4f10-4faf-b8af-8f2847c5f1e5');
  report := report || ' subuser_demo.get_delinquent_students=ok(' || n || ')';
  EXECUTE 'reset role';

  -- Representative (MLK) → Mis pagos and the delinquency banner.
  PERFORM set_config('request.jwt.claims', '{"sub":"5e5c2bfe-4cfe-4a68-a5b9-31d82b2cc2e2","role":"authenticated"}', true);
  EXECUTE 'set local role authenticated';
  SELECT count(*) INTO n FROM public.get_all_balances_for_family(
    'f300b0b0-7a4c-44e7-a20f-c551543d645e', '1364bf4c-3825-4b1a-b795-636a19089ed7', '8b30c1b4-64bd-4276-bfb2-8e8c270a41c8');
  report := report || ' rep_mlk.get_all_balances_for_family=ok(' || n || ')';
  SELECT count(*) INTO n FROM public.get_delinquent_balances_for_family(
    'f300b0b0-7a4c-44e7-a20f-c551543d645e', '1364bf4c-3825-4b1a-b795-636a19089ed7', '8b30c1b4-64bd-4276-bfb2-8e8c270a41c8');
  report := report || ' rep_mlk.get_delinquent_balances_for_family=ok(' || n || ')';
  EXECUTE 'reset role';

  -- 3. Direct calls that must now be refused.
  BEGIN
    EXECUTE 'set local role authenticated';
    PERFORM public.retire_student_plan_balances(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid());
    report := report || ' authenticated.retire=CALLABLE(BAD)';
  EXCEPTION WHEN insufficient_privilege THEN
    report := report || ' authenticated.retire=denied';
  END;
  EXECUTE 'reset role';

  BEGIN
    EXECUTE 'set local role authenticated';
    PERFORM * FROM public._moroso_balance_lines(gen_random_uuid(), gen_random_uuid());
    report := report || ' authenticated._moroso=CALLABLE(BAD)';
  EXCEPTION WHEN insufficient_privilege THEN
    report := report || ' authenticated._moroso=denied';
  END;
  EXECUTE 'reset role';

  BEGIN
    EXECUTE 'set local role authenticated';
    PERFORM public.rebuild_student_concept_balances_for_active_year();
    report := report || ' authenticated.rebuild=CALLABLE(BAD)';
  EXCEPTION WHEN insufficient_privilege THEN
    report := report || ' authenticated.rebuild=denied';
  END;
  EXECUTE 'reset role';

  BEGIN
    EXECUTE 'set local role anon';
    PERFORM * FROM public._moroso_balance_lines(gen_random_uuid(), gen_random_uuid());
    report := report || ' anon._moroso=CALLABLE(BAD)';
  EXCEPTION WHEN insufficient_privilege THEN
    report := report || ' anon._moroso=denied';
  END;
  EXECUTE 'reset role';

  -- 4. Always roll back.
  RAISE EXCEPTION '%', report;
END
$dryrun$;

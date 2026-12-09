-- Dry run of 20261209120000_s3_s4_definer_guards_and_grants.sql against production.
-- Records "before" results, applies the migration, records "after" and ALWAYS ends with an
-- exception, so the migration and the balance rebuild that the delinquency RPCs run are rolled
-- back. Read the results from the error message.
--
-- Run (writes, then rolls back; needs approval like any production write):
--   build: cat this file's prologue + the migration + the epilogue, as done in this file.
-- Expected: staff and service_role > 0 before and after; rep and teacher > 0 before, 0 after;
--   anon denied; authenticated keeps is_admin; anon-executable definer functions 0.
begin;
create temp table dryrun_result (step int, k text, v text) on commit drop;
grant all on dryrun_result to authenticated, service_role, anon;

create or replace function pg_temp.probe(_step int, _who text, _sub uuid, _school uuid, _year uuid)
returns void language plpgsql as $$
declare n int;
begin
  perform set_config('request.jwt.claims',
    case when _sub is null then '{"role":"service_role"}'
         else json_build_object('sub', _sub, 'role', 'authenticated')::text end, true);
  execute case when _sub is null then 'set local role service_role' else 'set local role authenticated' end;
  select count(*) into n from public.get_delinquent_students(_school, _year);
  insert into dryrun_result values (_step, _who || '.students', n::text);
  select count(*) into n from public.get_delinquent_families(_school, _year);
  insert into dryrun_result values (_step, _who || '.families', n::text);
  execute 'reset role';
end $$;

-- Before
select pg_temp.probe(1, 'staff_demo', '709064e4-9a70-4de7-b01f-0403f02acedd', 'd743589d-6a26-474e-8cad-873909885851', '83f2890a-4f10-4faf-b8af-8f2847c5f1e5');
select pg_temp.probe(1, 'teacher_demo', '6e4b0281-8545-45a2-a073-c8e702b739bb', 'd743589d-6a26-474e-8cad-873909885851', '83f2890a-4f10-4faf-b8af-8f2847c5f1e5');
select pg_temp.probe(1, 'rep_mlk', '5e5c2bfe-4cfe-4a68-a5b9-31d82b2cc2e2', '1364bf4c-3825-4b1a-b795-636a19089ed7', '8b30c1b4-64bd-4276-bfb2-8e8c270a41c8');
select pg_temp.probe(1, 'service_role', null, 'd743589d-6a26-474e-8cad-873909885851', '83f2890a-4f10-4faf-b8af-8f2847c5f1e5');

-- ===== migration =====
-- Security findings S3 and S4 (docs/PENDIENTES.md §0).
--
-- S3  get_delinquent_students and get_delinquent_families checked "has any user_roles row in this
--     school", so representatives and teachers could list every delinquent family of their school,
--     with amounts. The guard is now admin, school staff (is_school_staff) or the service_role key.
--     The service_role branch also fixes the automatic reminders: send-delinquency-reminders calls
--     get_delinquent_students with that key, there is no auth.uid(), and the old guard returned
--     nothing (0 reminders ever sent; today every school has reminder_mode = 'never').
--     Bodies are unchanged apart from the guard.
--
-- S4  Policy helpers that answer questions about another user (_user_id argument), the app RPCs
--     and the trigger functions were executable by anon through /rest/v1/rpc. This removes the
--     PUBLIC default and anon; authenticated (policies, app) and service_role keep EXECUTE, so
--     nothing changes for signed-in users. Anonymous reads of tables whose policies call these
--     helpers now get a permission error instead of 0 rows, as 91 tables already did. No page
--     reads tables without a session: login and password recovery use Auth only, and the
--     attendance scan goes through the record-attendance Edge Function. Trigger functions do not
--     need EXECUTE to fire.
--     The helpers still accept _user_id from authenticated callers; versions based on auth.uid()
--     in the private schema come with the H2 policy rewrite (docs/RENDIMIENTO.md).
--
-- resolve_student_display_names / resolve_user_display_names keep their guard: the virtual
-- classroom shows commenters' names to every role of the school. They only map ids the caller
-- already has to names.
--
-- After this migration no SECURITY DEFINER function in public is executable by anon
-- (docs/RENDIMIENTO.md §8.4). Any later migration that DROPs and re-CREATEs one of these must
-- repeat the REVOKE (docs/desc/CONVENTIONS.md §6).

-- S3: role-filtered guard.
CREATE OR REPLACE FUNCTION public.get_delinquent_students(_school_id uuid, _school_year_id uuid)
 RETURNS TABLE(student_id uuid, total_owed numeric, concepts jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (
    public.is_admin()
    OR public.is_school_staff(_school_id)
    -- send-delinquency-reminders calls it with the service_role key (no auth.uid()).
    OR auth.role() = 'service_role'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    m.student_id,
    SUM(m.balance)::numeric AS total_owed,
    jsonb_agg(jsonb_build_object(
      'plan_concept_id', m.plan_concept_id,
      'balance',         m.balance,
      'name',            COALESCE(m.concept_name, 'Concepto'),
      'due_day',         m.due_day,
      'due_month',       m.due_month,
      'is_recurring',    m.is_recurring
    )) AS concepts
  FROM public._moroso_balance_lines(_school_id, _school_year_id) m
  GROUP BY m.student_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_delinquent_families(_school_id uuid, _school_year_id uuid)
 RETURNS TABLE(family_id uuid, father_last_name text, mother_last_name text, family_user_id uuid, total_owed numeric, students jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (
    public.is_admin()
    OR public.is_school_staff(_school_id)
    -- send-delinquency-reminders calls it with the service_role key (no auth.uid()).
    OR auth.role() = 'service_role'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH lines AS (
    SELECT m.student_id AS sid, m.plan_concept_id, m.balance, m.due_day, m.due_month,
           m.is_recurring, m.concept_name, s.family_id AS fam_id
    FROM public._moroso_balance_lines(_school_id, _school_year_id) m
    JOIN public.students s ON s.id = m.student_id
    WHERE s.family_id IS NOT NULL
      AND s.status IN ('active', 'suspended')
  ),
  per_student AS (
    SELECT l.fam_id, l.sid,
           SUM(l.balance)::numeric AS student_owed,
           jsonb_agg(jsonb_build_object(
             'plan_concept_id', l.plan_concept_id,
             'balance',         l.balance,
             'name',            COALESCE(l.concept_name, 'Concepto'),
             'due_day',         l.due_day,
             'due_month',       l.due_month,
             'is_recurring',    l.is_recurring)) AS concepts
    FROM lines l
    GROUP BY l.fam_id, l.sid
  )
  SELECT f.id, f.father_last_name, f.mother_last_name, f.user_id,
         SUM(ps.student_owed)::numeric AS total_owed,
         jsonb_agg(jsonb_build_object(
           'student_id', ps.sid,
           'total_owed', ps.student_owed,
           'concepts',   ps.concepts)) AS students
  FROM per_student ps
  JOIN public.families f ON f.id = ps.fam_id
  GROUP BY f.id, f.father_last_name, f.mother_last_name, f.user_id;
END;
$function$;

-- S3 + S4: no EXECUTE for PUBLIC or anon; signed-in users and service_role keep it.
DO $grants$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    -- App RPCs
    'public.get_delinquent_students(uuid, uuid)',
    'public.get_delinquent_families(uuid, uuid)',
    'public.get_delinquent_balances_for_family(uuid, uuid, uuid)',
    'public.resolve_student_display_names(uuid[], uuid)',
    'public.resolve_user_display_names(uuid[], uuid)',
    -- Policy helpers
    'public.is_admin()',
    'public.has_role(uuid, public.app_role)',
    'public.has_permission(uuid, text)',
    'public.user_has_permission(uuid, uuid, text)',
    'public.is_school_owner(uuid, uuid)',
    'public.user_school_id(uuid)',
    'public.user_shares_school(uuid, uuid)',
    'public.user_is_student(uuid)',
    'public.teacher_owns_assignment(uuid, uuid)',
    'public.representative_child_in_assignment(uuid, uuid)',
    'public.student_in_assignment(uuid, uuid)',
    'public.user_has_school_access_to_family(uuid, uuid)',
    'public.user_has_school_access_to_student(uuid, uuid)',
    -- Trigger and event-trigger functions
    'public.cleanup_student_balances_on_plan_removal()',
    'public.create_attendance_token()',
    'public.create_classroom_access_code_on_enrollment()',
    'public.create_client_account_for_school()',
    'public.create_default_form_fields()',
    'public.create_student_attendance_token()',
    'public.handle_payment_plan_concept_balance_sync()',
    'public.handle_student_payment_plan_balance_sync()',
    'public.handle_student_payment_plan_change()',
    'public.rls_auto_enable()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
  END LOOP;
END
$grants$;
-- ===== end of migration =====

-- After
select pg_temp.probe(2, 'staff_demo', '709064e4-9a70-4de7-b01f-0403f02acedd', 'd743589d-6a26-474e-8cad-873909885851', '83f2890a-4f10-4faf-b8af-8f2847c5f1e5');
select pg_temp.probe(2, 'teacher_demo', '6e4b0281-8545-45a2-a073-c8e702b739bb', 'd743589d-6a26-474e-8cad-873909885851', '83f2890a-4f10-4faf-b8af-8f2847c5f1e5');
select pg_temp.probe(2, 'rep_mlk', '5e5c2bfe-4cfe-4a68-a5b9-31d82b2cc2e2', '1364bf4c-3825-4b1a-b795-636a19089ed7', '8b30c1b4-64bd-4276-bfb2-8e8c270a41c8');
select pg_temp.probe(2, 'service_role', null, 'd743589d-6a26-474e-8cad-873909885851', '83f2890a-4f10-4faf-b8af-8f2847c5f1e5');

do $checks$
declare
  n int;
  report text := '';
  r record;
begin
  -- Representative still sees their own family's debt.
  perform set_config('request.jwt.claims', '{"sub":"5e5c2bfe-4cfe-4a68-a5b9-31d82b2cc2e2","role":"authenticated"}', true);
  execute 'set local role authenticated';
  select count(*) into n from public.get_delinquent_balances_for_family(
    'f300b0b0-7a4c-44e7-a20f-c551543d645e', '1364bf4c-3825-4b1a-b795-636a19089ed7', '8b30c1b4-64bd-4276-bfb2-8e8c270a41c8');
  insert into dryrun_result values (2, 'rep_mlk.own_family_balances', n::text);
  -- authenticated keeps the policy helpers.
  insert into dryrun_result values (2, 'authenticated.is_admin', public.is_admin()::text);
  execute 'reset role';

  -- anon is refused.
  begin
    execute 'set local role anon';
    perform public.is_admin();
    insert into dryrun_result values (2, 'anon.is_admin', 'CALLABLE(BAD)');
  exception when insufficient_privilege then
    insert into dryrun_result values (2, 'anon.is_admin', 'denied');
  end;
  execute 'reset role';
  begin
    execute 'set local role anon';
    perform * from public.get_delinquent_students(gen_random_uuid(), gen_random_uuid());
    insert into dryrun_result values (2, 'anon.get_delinquent_students', 'CALLABLE(BAD)');
  exception when insufficient_privilege then
    insert into dryrun_result values (2, 'anon.get_delinquent_students', 'denied');
  end;
  execute 'reset role';

  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute');
  insert into dryrun_result values (2, 'anon_executable_definer_functions', n::text);

  for r in select * from dryrun_result order by k, step loop
    report := report || format(E'\n%s %s = %s', case r.step when 1 then 'before' else 'after ' end, r.k, r.v);
  end loop;
  raise exception 'DRYRUN%', report;
end
$checks$;

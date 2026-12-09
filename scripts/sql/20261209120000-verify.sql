-- Read-only check after applying 20261209120000_s3_s4_definer_guards_and_grants.sql.
-- Run: node scripts/prod-readonly-query.mjs scripts/sql/20261209120000-verify.sql
-- Expected: anon_executable_definer = 0; guard_fixed = 2; the 28 functions listed with
-- anon = false and authenticated = true and service_role = true.
select
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')) as anon_executable_definer,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('get_delinquent_students', 'get_delinquent_families')
      and p.prosrc like '%is_school_staff(_school_id)%' and p.prosrc like '%service_role%') as guard_fixed,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any(array[
      'get_delinquent_students', 'get_delinquent_families', 'get_delinquent_balances_for_family',
      'resolve_student_display_names', 'resolve_user_display_names', 'is_admin', 'has_role',
      'has_permission', 'user_has_permission', 'is_school_owner', 'user_school_id',
      'user_shares_school', 'user_is_student', 'teacher_owns_assignment',
      'representative_child_in_assignment', 'student_in_assignment',
      'user_has_school_access_to_family', 'user_has_school_access_to_student',
      'cleanup_student_balances_on_plan_removal', 'create_attendance_token',
      'create_classroom_access_code_on_enrollment', 'create_client_account_for_school',
      'create_default_form_fields', 'create_student_attendance_token',
      'handle_payment_plan_concept_balance_sync', 'handle_student_payment_plan_balance_sync',
      'handle_student_payment_plan_change', 'rls_auto_enable'])
      and not has_function_privilege('anon', p.oid, 'execute')
      and has_function_privilege('authenticated', p.oid, 'execute')
      and has_function_privilege('service_role', p.oid, 'execute')) as functions_ok,
  (select count(*) from supabase_migrations.schema_migrations where version = '20261209120000') as migration_recorded,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosrc like '%' || chr(65533) || '%') as fffd_in_functions;

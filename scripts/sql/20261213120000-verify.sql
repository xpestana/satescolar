-- Read-only check after applying 20261213120000_h2_policies_private_helpers.sql.
-- Run: node scripts/prod-readonly-query.mjs scripts/sql/20261213120000-verify.sql
-- Expected: private_functions=18, private_anon=0, anon_executable_definer=0,
--   authenticated_userid_fns=0, service_role_userid_fns=14, policies=538, leftovers=0,
--   migration_recorded=1, s3s4_recorded=1, fffd_in_policies=0.
select
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private') as private_functions,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'execute')) as private_anon,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')) as anon_executable_definer,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
      and p.proname in ('has_role', 'has_permission', 'user_has_permission', 'is_school_owner', 'user_school_id',
        'user_shares_school', 'user_is_student', 'teacher_owns_assignment', 'representative_child_in_assignment',
        'representative_child_in_gcrp_assignment', 'representative_owns_student', 'student_in_assignment',
        'user_has_school_access_to_family', 'user_has_school_access_to_student')) as authenticated_userid_fns,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('service_role', p.oid, 'execute')
      and p.proname in ('has_role', 'has_permission', 'user_has_permission', 'is_school_owner', 'user_school_id',
        'user_shares_school', 'user_is_student', 'teacher_owns_assignment', 'representative_child_in_assignment',
        'representative_child_in_gcrp_assignment', 'representative_owns_student', 'student_in_assignment',
        'user_has_school_access_to_family', 'user_has_school_access_to_student')) as service_role_userid_fns,
  (select count(*) from pg_policies where schemaname = 'public') as policies,
  (select count(*) from pg_policies where schemaname = 'public'
    and (coalesce(qual, '') || coalesce(with_check, '')) ~ '(JOIN teachers|FROM teachers|JOIN families|user_shares_school\(|teacher_owns_assignment\(|representative_child_in_assignment\(|is_school_staff\()') as leftovers,
  (select count(*) from supabase_migrations.schema_migrations where version = '20261213120000') as migration_recorded,
  (select count(*) from supabase_migrations.schema_migrations where version = '20261209130000') as s3s4_recorded,
  (select count(*) from pg_policies where (coalesce(qual, '') || coalesce(with_check, '')) like '%' || chr(65533) || '%') as fffd_in_policies;

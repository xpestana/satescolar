do $$
declare
  anon_definer int; auth_userid_fns int; private_anon int; policies int; leftovers int; summary text;
begin
  select count(*) into anon_definer from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosecdef and has_function_privilege('anon', p.oid, 'execute');
  select count(*) into auth_userid_fns from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
      and p.proname in ('has_role', 'has_permission', 'user_has_permission', 'is_school_owner', 'user_school_id',
        'user_shares_school', 'user_is_student', 'teacher_owns_assignment', 'representative_child_in_assignment',
        'representative_child_in_gcrp_assignment', 'representative_owns_student', 'student_in_assignment',
        'user_has_school_access_to_family', 'user_has_school_access_to_student');
  select count(*) into private_anon from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'execute');
  select count(*) into policies from pg_policies where schemaname = 'public';
  select count(*) into leftovers from pg_policies where schemaname = 'public'
    and (coalesce(qual, '') || coalesce(with_check, '')) ~ '(JOIN teachers|FROM teachers|user_shares_school\(|teacher_owns_assignment\(|representative_child_in_assignment\()';

  select string_agg(format('%s=%s', k, v), '; ' order by k) into summary from dryrun_result;

  raise exception 'DRYRUN anon_definer=% authenticated_userid_fns=% private_anon=% policies=% leftovers=% || %',
    anon_definer, auth_userid_fns, private_anon, policies, leftovers, summary;
end $$;

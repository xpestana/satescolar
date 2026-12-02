-- Read-only check after applying 20261202160000_revoke_internal_balance_functions.sql.
-- Run: node scripts/prod-readonly-query.mjs scripts/sql/20261202160000-verify.sql
-- Expected: anon = false and authenticated = false on every row; service_role = true.
-- Then run the §8.4 query of docs/RENDIMIENTO.md: anon-executable definer functions go from 33 to 27.
select p.oid::regprocedure as function,
  has_function_privilege('anon', p.oid, 'execute') as anon,
  has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
  has_function_privilege('service_role', p.oid, 'execute') as service_role
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'retire_student_plan_balances',
    'sync_unpaid_balances_for_plan_concept',
    'create_missing_student_concept_balances_for_assignment',
    'create_missing_student_concept_balances_for_plan_concept',
    'populate_default_primary_indicators',
    '_moroso_balance_lines',
    'rebuild_student_concept_balances_for_active_year'
  )
order by 1;

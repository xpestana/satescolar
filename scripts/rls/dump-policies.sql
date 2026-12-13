-- Live RLS policies of public, as JSON, for scripts/rls/h2-policy-rewrite.mjs.
-- Run: RAW_JSON=1 node scripts/prod-readonly-query.mjs scripts/rls/dump-policies.sql > policies.json
select json_agg(row_to_json(p) order by tablename, policyname) from (
  select tablename, policyname, permissive, roles::text roles, cmd, qual, with_check
  from pg_policies where schemaname = 'public'
) p;

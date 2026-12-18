with t as (
  select c.relname as tbl,
    exists (select 1 from information_schema.columns k where k.table_schema='public' and k.table_name=c.relname and k.column_name='school_id') as has_school
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r'
)
select tbl,
  (xpath('/row/c/text()', query_to_xml(format('select count(*) c from public.%I', tbl), false, true, '')))[1]::text::int as total,
  case when has_school then (xpath('/row/c/text()', query_to_xml(format('select coalesce(max(n),0) c from (select count(*) n from public.%I group by school_id) x', tbl), false, true, '')))[1]::text::int end as max_por_colegio
from t
order by total desc

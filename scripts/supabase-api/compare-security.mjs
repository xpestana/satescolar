// Compares the security-relevant shape of dev against production (production is read inside a
// READ ONLY transaction). Exits 1 when they differ. See docs/ENTORNO-DEV.md.
//
//   node scripts/supabase-api/compare-security.mjs
//
// Compares: the counters of scripts/sql/20261213120000-verify.sql (anon_executable_definer must be 0),
// RLS on/off per table, every policy (roles, command and expression), every function in public/private
// (SECURITY DEFINER, search_path, body hash and EXECUTE for anon/authenticated/service_role), table
// privileges of anon/authenticated, storage buckets and storage policies, columns, triggers and
// constraints (PK, FK, UNIQUE, CHECK).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, parseArgs, resolveTarget, sql } from "./lib.mjs";

const { flags } = parseArgs();
const dev = resolveTarget({ ...flags, target: "dev" }, { writes: false });
const prod = resolveTarget({ ...flags, target: "prod" }, { writes: false });

const verify = readFileSync(join(REPO_ROOT, "scripts", "sql", "20261213120000-verify.sql"), "utf8")
  .split(/\r?\n/)
  .filter((l) => !l.trim().startsWith("--"))
  .join("\n")
  .replace(/;\s*$/, "");

const FINGERPRINT = `
select item from (
  select 'rls|' || c.relname || '|' || c.relrowsecurity || '|' || c.relforcerowsecurity as item
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')
  union all
  select 'policy|' || schemaname || '.' || tablename || '|' || policyname || '|' || cmd || '|' || permissive
         || '|' || array_to_string(array(select unnest(roles) order by 1), ',')
         || '|' || md5(replace(coalesce(qual, '') || '#' || coalesce(with_check, ''), chr(13), ''))
    from pg_policies where schemaname in ('public', 'storage')
  union all
  select 'function|' || n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
         || '|definer=' || p.prosecdef
         || '|config=' || coalesce(array_to_string(p.proconfig, ','), '')
         || '|anon=' || has_function_privilege('anon', p.oid, 'execute')
         || '|auth=' || has_function_privilege('authenticated', p.oid, 'execute')
         || '|service=' || has_function_privilege('service_role', p.oid, 'execute')
         || '|body=' || md5(btrim(regexp_replace(p.prosrc, '[[:space:]]+', ' ', 'g')))
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private')
  union all
  select 'grant|' || table_schema || '.' || table_name || '|' || grantee || '|'
         || string_agg(privilege_type, ',' order by privilege_type)
    from information_schema.role_table_grants
   where table_schema = 'public' and grantee in ('anon', 'authenticated')
   group by table_schema, table_name, grantee
  union all
  select 'bucket|' || id || '|public=' || public || '|limit=' || coalesce(file_size_limit::text, '')
         || '|mime=' || coalesce(array_to_string(allowed_mime_types, ','), '')
    from storage.buckets
  union all
  select 'column|' || table_name || '.' || column_name || '|' || data_type || '|' || is_nullable
    from information_schema.columns where table_schema = 'public'
  union all
  select 'trigger|' || event_object_table || '|' || trigger_name || '|' || event_manipulation || '|' || md5(replace(action_statement, chr(13), ''))
    from information_schema.triggers where trigger_schema = 'public'
  union all
  select 'constraint|' || conrelid::regclass::text || '|' || conname || '|' || contype::text || '|' || pg_get_constraintdef(oid)
    from pg_constraint where connamespace = 'public'::regnamespace
) t order by 1`;

async function snapshot(t) {
  const [counters] = await sql(t.token, t.ref, verify, { readOnly: t.target === "prod" });
  const rows = await sql(t.token, t.ref, FINGERPRINT, { readOnly: t.target === "prod" });
  return { counters, items: new Set(rows.map((r) => r.item)) };
}

const [d, p] = await Promise.all([snapshot(dev), snapshot(prod)]);

console.log("\nControl de seguridad (scripts/sql/20261213120000-verify.sql):");
const keys = Object.keys(p.counters);
console.table(Object.fromEntries(keys.map((k) => [k, { prod: p.counters[k], dev: d.counters[k] }])));

// public._docker_migrations is a leftover of the local Docker runner in production; dev does not need it.
const known = (x) => x.includes("_docker_migrations");
const onlyProd = [...p.items].filter((x) => !d.items.has(x) && !known(x));
const onlyDev = [...d.items].filter((x) => !p.items.has(x));
const byKind = (list) =>
  list.reduce((acc, x) => ((acc[x.split("|")[0]] = (acc[x.split("|")[0]] ?? 0) + 1), acc), {});
console.log(`Huella: prod ${p.items.size} elementos, dev ${d.items.size}.`);
console.log("Solo en prod:", byKind(onlyProd), " Solo en dev:", byKind(onlyDev));
const show = Number(flags.show ?? 40);
for (const x of onlyProd.slice(0, show)) console.log("  - prod:", x);
for (const x of onlyDev.slice(0, show)) console.log("  + dev: ", x);

// Only the security counters must match; the two migration-bookkeeping counters are informative.
const mustMatch = keys.filter((k) => !/_recorded$/.test(k));
const countersDiffer = mustMatch.some((k) => String(p.counters[k]) !== String(d.counters[k]));
const ok = !countersDiffer && !onlyProd.length && !onlyDev.length && Number(d.counters.anon_executable_definer) === 0;
console.log(ok ? "\n✓ Dev y prod coinciden." : "\n✖ Hay diferencias (ver arriba).");
process.exit(ok ? 0 : 1);

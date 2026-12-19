// Copies public reference data from production (read-only) into dev: Venezuelan geography and the
// BCV exchange rates. Nothing of schools, students, families, staff or payments: those are personal
// data and dev uses invented data (seed-dev.mjs). See docs/ENTORNO-DEV.md.
//
//   node scripts/supabase-api/copy-reference-data.mjs
import { fail, parseArgs, resolveTarget, sql } from "./lib.mjs";

// Order matters (foreign keys). Only tables with no school/person data may be listed here.
const TABLES = ["states", "municipalities", "parishes", "cities", "bcv_rates"];

const { flags } = parseArgs();
const dev = resolveTarget({ ...flags, target: "dev" });
const prod = resolveTarget({ ...flags, target: "prod" }, { writes: false });
if (!dev.ref) fail("No hay proyecto dev.");

for (const table of TABLES) {
  const [{ rows }] = await sql(
    prod.token,
    prod.ref,
    `select coalesce(json_agg(t), '[]'::json) as rows from public.${table} t`,
    { readOnly: true },
  );
  const json = JSON.stringify(rows).replace(/'/g, "''");
  await sql(
    dev.token,
    dev.ref,
    `insert into public.${table} select * from json_populate_recordset(null::public.${table}, '${json}'::json)
     on conflict do nothing;`,
  );
  const [{ n }] = await sql(dev.token, dev.ref, `select count(*)::int as n from public.${table}`);
  console.log(`  ✓ ${table}: ${rows.length} en prod, ${n} en dev`);
}

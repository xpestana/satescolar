// RLS access matrix: for each persona, what each RLS-protected table in `public` lets it SELECT
// (row count + order-independent content hash). Runs in production inside READ ONLY
// transactions through the Supabase Management API. Use it before and after any change to
// policies or security-definer helpers: both snapshots must match (see docs/RENDIMIENTO.md).
//
// Snapshot: node scripts/rls-access-matrix.mjs snapshot <personas.json> <out.json>
// Compare:  node scripts/rls-access-matrix.mjs compare <before.json> <after.json>
//
// personas.json: [{ "name": "owner_mlk", "userId": "<uuid>" }, { "name": "anon", "userId": null }]
// A null userId runs as the `anon` role; otherwise as `authenticated` with that user's JWT claims.
// Only SELECT is measured: write policies (INSERT/UPDATE/DELETE) need a test on the local stack.
// Content hashes include every column, so rows edited between two snapshots show as changes.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(new URL("../.env", import.meta.url));
const env = Object.fromEntries(
  readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i), line.slice(i + 1).replace(/^"|"$/g, "")];
    }),
);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function runReadOnly(sql) {
  const response = await fetch(
    `https://api.supabase.com/v1/projects/${env.VITE_SUPABASE_PROJECT_ID}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: `begin transaction read only;\n${sql}\n;` }),
    },
  );
  const body = await response.text();
  if (!response.ok) return { error: body };
  return { rows: JSON.parse(body) };
}

function personaPrelude(persona) {
  if (persona.userId === null) return "set local role anon;";
  if (!UUID.test(persona.userId)) throw new Error(`Invalid userId for ${persona.name}`);
  const claims = JSON.stringify({ sub: persona.userId, role: "authenticated" });
  return `set local role authenticated;\nset local request.jwt.claims = '${claims}';`;
}

function tableProbe(tableFilter) {
  return `select c.relname as tbl,
  (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', c.relname), false, true, '')))[1]::text as cnt,
  (xpath('/row/h/text()', query_to_xml(format('select md5(coalesce(string_agg(md5(t::text), '','' order by md5(t::text)), '''')) as h from public.%I t', c.relname), false, true, '')))[1]::text as hash
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r','p') and c.relrowsecurity ${tableFilter}
order by 1`;
}

async function listTables() {
  const { rows, error } = await runReadOnly(
    "select c.relname as tbl from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','p') and c.relrowsecurity order by 1",
  );
  if (error) throw new Error(error);
  return rows.map((r) => r.tbl);
}

async function snapshotPersona(persona, tables) {
  const prelude = personaPrelude(persona);
  const all = await runReadOnly(`${prelude}\n${tableProbe("")}`);
  if (!all.error) return Object.fromEntries(all.rows.map((r) => [r.tbl, { count: Number(r.cnt), hash: r.hash }]));

  // One table failed (e.g. "permission denied for function"): probe them one by one.
  const result = {};
  for (const table of tables) {
    const one = await runReadOnly(`${prelude}\n${tableProbe(`and c.relname = '${table.replace(/'/g, "''")}'`)}`);
    if (one.error) {
      const match = one.error.match(/ERROR:\s+[0-9A-Z]+:\s+([^\\"]+)/);
      result[table] = { error: match ? match[1].trim() : "error" };
    } else {
      result[table] = { count: Number(one.rows[0].cnt), hash: one.rows[0].hash };
    }
  }
  return result;
}

async function snapshot(personasFile, outFile) {
  const personas = JSON.parse(readFileSync(personasFile, "utf8"));
  const tables = await listTables();
  const out = { takenAt: new Date().toISOString(), tables, personas: {} };
  for (const persona of personas) {
    const started = Date.now();
    out.personas[persona.name] = { userId: persona.userId, tables: await snapshotPersona(persona, tables) };
    const errors = Object.values(out.personas[persona.name].tables).filter((t) => t.error).length;
    console.log(`${persona.name}: ${tables.length} tables, ${errors} with error, ${Date.now() - started} ms`);
  }
  writeFileSync(outFile, JSON.stringify(out, null, 2));
  console.log(`Saved ${outFile}`);
}

function compare(beforeFile, afterFile) {
  const before = JSON.parse(readFileSync(beforeFile, "utf8"));
  const after = JSON.parse(readFileSync(afterFile, "utf8"));
  let differences = 0;
  for (const [name, persona] of Object.entries(before.personas)) {
    const other = after.personas[name];
    if (!other) {
      console.log(`${name}: missing in ${afterFile}`);
      differences++;
      continue;
    }
    for (const [table, b] of Object.entries(persona.tables)) {
      const a = other.tables[table];
      if (JSON.stringify(a) !== JSON.stringify(b)) {
        differences++;
        console.log(`${name} · ${table}: ${JSON.stringify(b)} -> ${JSON.stringify(a)}`);
      }
    }
  }
  console.log(differences === 0 ? "No differences." : `${differences} difference(s).`);
  process.exitCode = differences === 0 ? 0 : 1;
}

const [mode, first, second] = process.argv.slice(2);
if (mode === "snapshot" && first && second) await snapshot(first, second);
else if (mode === "compare" && first && second) compare(first, second);
else {
  console.error("Usage: snapshot <personas.json> <out.json> | compare <before.json> <after.json>");
  process.exit(1);
}

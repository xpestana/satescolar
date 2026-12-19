// Applies supabase/migrations/*.sql through the Management API and records each version in
// supabase_migrations.schema_migrations (the same table the Supabase CLI uses). See docs/ENTORNO-DEV.md.
//
// Dev (default): applies every file whose version is not recorded yet, in order.
//   node scripts/supabase-api/apply-migrations.mjs                 # all pending, dev
//   node scripts/supabase-api/apply-migrations.mjs --dry-run       # only list what would run
//   node scripts/supabase-api/apply-migrations.mjs --only=20261219150000
//
// Prod: one file at a time, only with --only and --confirm-prod (and the owner's OK). Never "all
// pending": production has ~60 historical migrations that were applied by hand without being recorded,
// so "pending" there does not mean "not applied".
//   node scripts/supabase-api/apply-migrations.mjs --target=prod --only=<version> --confirm-prod
//
// Each file runs inside one transaction together with its schema_migrations insert, unless the file
// has its own BEGIN/COMMIT (then it runs as written and is recorded right after).
// The early seed (scripts/seeds/early) is applied once public.schools exists, as in run-migrations.sh:
// some historical migrations insert rows that point at that school id.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, fail, parseArgs, resolveTarget, sql } from "./lib.mjs";

const { flags } = parseArgs();
const { target, ref, token } = resolveTarget(flags, { writes: !flags["dry-run"] });
if (!ref) fail("No hay proyecto destino (SUPABASE_DEV_PROJECT_ID vacío).");
if (target === "prod" && !flags.only) fail("En producción solo se aplica una migración: usa --only=<versión>.");

const dir = join(REPO_ROOT, "supabase", "migrations");
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => ({ file: f, version: f.split("_")[0], name: f.replace(/^\d+_?/, "").replace(/\.sql$/, "") }));

if (target === "dev") {
  await sql(
    token,
    ref,
    `create schema if not exists supabase_migrations;
     create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);`,
  );
  // Platform setup that production has but no migration creates (idempotent). See bootstrap/*.sql.
  if (!flags["dry-run"]) {
    const bootDir = join(REPO_ROOT, "scripts", "supabase-api", "bootstrap");
    for (const f of readdirSync(bootDir).filter((x) => x.endsWith(".sql")).sort()) {
      await sql(token, ref, readFileSync(join(bootDir, f), "utf8"));
      console.log(`  + bootstrap ${f}`);
    }
  }
}
const recorded = new Set(
  (await sql(token, ref, "select version from supabase_migrations.schema_migrations")).map((r) => r.version),
);

let pending = files.filter((f) => !recorded.has(f.version));
if (flags.only) {
  pending = files.filter((f) => f.version === flags.only);
  if (!pending.length) fail(`No hay archivo con versión ${flags.only}.`);
  if (recorded.has(flags.only)) fail(`${flags.only} ya está registrada en ${target}.`);
}
if (flags.until) pending = pending.filter((f) => f.version <= flags.until);

console.log(`${target} (${ref}): ${recorded.size} registradas, ${pending.length} por aplicar.`);
if (flags["dry-run"]) {
  for (const f of pending) console.log(`  · ${f.file}`);
  process.exit(0);
}

const earlyDir = join(REPO_ROOT, "scripts", "seeds", "early");
let earlyDone = target === "prod";
async function earlySeeds() {
  if (earlyDone) return;
  const [{ exists }] = await sql(token, ref, "select to_regclass('public.schools') is not null as exists");
  if (!exists) return;
  for (const f of readdirSync(earlyDir).filter((x) => x.endsWith(".sql")).sort()) {
    await sql(token, ref, readFileSync(join(earlyDir, f), "utf8"));
    console.log(`  + semilla temprana ${f}`);
  }
  earlyDone = true;
}

const quote = (s) => `'${s.replace(/'/g, "''")}'`;
for (const f of pending) {
  await earlySeeds();
  // Some files start with a UTF-8 BOM, which Postgres rejects.
  let body = readFileSync(join(dir, f.file), "utf8").replace(/^\uFEFF/, "");
  // Some migrations were generated from production's live policies and drop policies that were
  // created there by hand (never in a migration). In dev those policies may not exist; the
  // migration recreates them right after, so DROP ... IF EXISTS gives the same end state.
  if (target === "dev") body = body.replace(/\bDROP POLICY (?!IF EXISTS)/g, "DROP POLICY IF EXISTS ");
  const record = `insert into supabase_migrations.schema_migrations (version, name, statements)
    values (${quote(f.version)}, ${quote(f.name)}, array[]::text[]) on conflict (version) do nothing;`;
  const ownTx = /^\s*begin\s*;/im.test(body) && /^\s*commit\s*;/im.test(body);
  const started = Date.now();
  try {
    if (ownTx) {
      await sql(token, ref, body);
      await sql(token, ref, record);
    } else {
      await sql(token, ref, `begin;\n${body}\n;\n${record}\ncommit;`);
    }
  } catch (e) {
    fail(`Falló ${f.file} (no se registró; lo anterior quedó aplicado):\n${e.message}`);
  }
  console.log(`  ✓ ${f.file} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
}
await earlySeeds();
await sql(token, ref, "notify pgrst, 'reload schema';");
console.log("Hecho.");

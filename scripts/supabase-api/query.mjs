// Runs SQL (a file or an inline string) against dev. With --target=prod it runs inside a READ ONLY
// transaction, like scripts/prod-readonly-query.mjs. See docs/ENTORNO-DEV.md.
//
//   node scripts/supabase-api/query.mjs "select count(*) from public.schools"
//   node scripts/supabase-api/query.mjs consulta.sql
//   node scripts/supabase-api/query.mjs --target=prod consulta.sql      # solo lectura
// --json prints the raw rows.
import { existsSync, readFileSync } from "node:fs";
import { fail, parseArgs, resolveTarget, sql } from "./lib.mjs";

const { flags, positional } = parseArgs();
const t = resolveTarget(flags, { writes: false });
if (!t.ref) fail("No hay proyecto destino.");
const arg = positional.join(" ");
if (!arg) fail('Uso: node scripts/supabase-api/query.mjs "<sql>" | archivo.sql');
const query = existsSync(arg) ? readFileSync(arg, "utf8") : arg;
const rows = await sql(t.token, t.ref, query, { readOnly: t.target === "prod" });
if (flags.json || !Array.isArray(rows) || !rows.length) console.log(JSON.stringify(rows, null, 1));
else console.table(rows);

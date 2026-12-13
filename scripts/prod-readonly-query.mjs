// Runs a SQL file against production through the Supabase Management API, inside a
// READ ONLY transaction (any write fails). Used for performance baselines; see docs/RENDIMIENTO.md.
//
// Usage: node scripts/prod-readonly-query.mjs <file.sql>
// Set RAW_JSON=1 to print the raw JSON response instead of a table.
// Needs VITE_SUPABASE_PROJECT_ID and SUPABASE_ACCESS_TOKEN in .env.
//
// To measure a query under RLS as a real user, start the SQL file with:
//   set local role authenticated;
//   set local request.jwt.claims = '{"sub":"<user uuid>","role":"authenticated"}';
//   explain (analyze, buffers, costs off) select ...;
import { readFileSync } from "node:fs";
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

const sqlFile = process.argv[2];
if (!sqlFile) {
  console.error("Usage: node scripts/prod-readonly-query.mjs <file.sql>");
  process.exit(1);
}

const query = `begin transaction read only;\n${readFileSync(sqlFile, "utf8")}\n;`;
const response = await fetch(
  `https://api.supabase.com/v1/projects/${env.VITE_SUPABASE_PROJECT_ID}/database/query`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  },
);

const body = await response.text();
if (!response.ok) {
  console.error(response.status, body);
  process.exit(1);
}
if (process.env.RAW_JSON) {
  console.log(body);
  process.exit(0);
}
const rows = JSON.parse(body);
if (Array.isArray(rows) && rows.length > 0 && typeof rows[0] === "object") console.table(rows);
else console.log(body);

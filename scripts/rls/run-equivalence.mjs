// Runs an equivalence check (e.g. scripts/sql/20261213120000-equivalence.sql) in chunks of
// personas: the Management API cuts a request at ~100 s and one persona takes ~15 s.
// Each chunk is its own transaction that ends with an exception, so nothing is kept.
// Usage: node scripts/rls/run-equivalence.mjs <check.sql> <personas> <chunk> <out.jsonl>
import { readFileSync, appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(new URL("../../.env", import.meta.url));
const env = Object.fromEntries(
  readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i), line.slice(i + 1).replace(/^"|"$/g, "")];
    }),
);

const [file, total, chunk, out] = process.argv.slice(2);
if (!file || !total || !chunk || !out) {
  console.error("Usage: node scripts/rls/run-equivalence.mjs <check.sql> <personas> <chunk> <out.jsonl>");
  process.exit(1);
}
const template = readFileSync(file, "utf8");
const marker = /offset 0 limit 1000 -- PERSONAS/;
if (!marker.test(template)) throw new Error("PERSONAS marker not found");

let mismatches = 0;
for (let off = 0; off < Number(total); off += Number(chunk)) {
  const query = template.replace(marker, `offset ${off} limit ${chunk} -- PERSONAS`);
  const t0 = Date.now();
  const response = await fetch(
    `https://api.supabase.com/v1/projects/${env.VITE_SUPABASE_PROJECT_ID}/database/query`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    },
  );
  const text = (await response.text()).slice(0, 4000);
  appendFileSync(out, JSON.stringify({ off, ms: Date.now() - t0, status: response.status, text }) + "\n");
  const result = text.match(/EQUIVALENCE personas=\d+ checks=\d+ mismatching_checks=(\d+)[^\\]*/);
  if (!result) {
    console.error(off, "unexpected answer:", text.slice(0, 300));
    process.exit(1);
  }
  mismatches += Number(result[1]);
  console.log(off, result[0].slice(0, 200));
}
console.log(mismatches === 0 ? "OK: no differences" : `DIFFERENCES in ${mismatches} checks (see ${out})`);
process.exit(mismatches === 0 ? 0 : 1);

// Lists Supabase reads with no row bound (no range/limit/single/maybeSingle/fetchAllRows) on tables
// that are, or are about to be, over the 1,000 rows PostgREST returns per request. See RENDIMIENTO H3.
//
// Usage:
//   RAW_JSON=1 node scripts/prod-readonly-query.mjs scripts/sql/table-sizes.sql > sizes.json
//   node scripts/scan-unbounded-reads.mjs sizes.json candidates.json
// The output still needs a human pass: a filter by one student, family or section keeps it small.
import fs from "node:fs";
import path from "node:path";
const sizes = Object.fromEntries(JSON.parse(fs.readFileSync(process.argv[2], "utf8")).map((r) => [r.tbl, r]));
const roots = ["src", "supabase/functions"];
const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== "node_modules") walk(p); } else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name)) files.push(p); } };
roots.forEach(walk);
const out = [];
for (const f of files) {
  const src = fs.readFileSync(f, "utf8");
  const re = /\.from\(\s*["'`](\w+)["'`]\s*\)/g;
  let m;
  while ((m = re.exec(src))) {
    const table = m[1];
    // chain: from the match to the end of the statement (balanced parens, stop at ; or blank line at depth 0)
    let i = m.index + m[0].length, depth = 0;
    for (; i < src.length; i++) { const c = src[i]; if ("([{".includes(c)) depth++; else if (")]}".includes(c)) { if (depth === 0) break; depth--; } else if (c === ";" && depth === 0) break; }
    const chain = src.slice(m.index, i);
    if (!/\.select\(/.test(chain)) continue;
    if (/\.(insert|update|upsert|delete)\(/.test(chain)) continue;
    if (/\.(range|limit|single|maybeSingle)\(/.test(chain) || /head:\s*true/.test(chain)) continue;
    const before = src.slice(Math.max(0, m.index - 250), m.index);
    if (/fetchAllRows(In)?\s*(<[^>]*>)?\(\s*(\([^)]*\)|\w+)\s*=>\s*(\n|\s)*(supabase|client|db|admin\w*)?\s*$/.test(before) || /fetchAllRows(In)?[\s\S]{0,200}=>\s*[\s\S]{0,60}$/.test(before)) continue;
    const filters = [...chain.matchAll(/\.(eq|in|is|gte|lte|gt|lt|neq|or|filter|match|contains|not)\(\s*["'`]?([\w.]+)?/g)].map((x) => `${x[1]}:${x[2] ?? ""}`);
    const line = src.slice(0, m.index).split("\n").length;
    const s = sizes[table];
    out.push({ file: f.replace(/\\/g, "/"), line, table, total: s?.total ?? 0, maxSchool: s?.max_por_colegio ?? null, filters: filters.join(" ") });
  }
}
const big = new Set(["payment_items", "payment_method_entries", "payroll_payment_items", "students", "representatives", "families", "profiles"]);
const cand = out.filter((r) => r.total >= 500 || big.has(r.table));
console.log("reads without bound:", out.length, "| on big tables:", cand.length);
fs.writeFileSync(process.argv[3], JSON.stringify(cand, null, 1));
const byTable = {};
cand.forEach((r) => (byTable[r.table] = (byTable[r.table] ?? 0) + 1));
console.log(Object.entries(byTable).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t}:${n}`).join("  "));

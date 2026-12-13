// Rewrites production RLS policies for H2 (docs/RENDIMIENTO.md) and the S4 redesign
// (docs/PENDIENTES.md §0): nested RLS and per-row helper calls become uncorrelated
// "x IN (SELECT private.<set>())" checks, and no policy passes auth.uid() to a helper.
//
// Usage:
//   1. Dump the live policies (read-only):
//        RAW_JSON=1 node scripts/prod-readonly-query.mjs scripts/rls/dump-policies.sql > policies.json
//   2. node scripts/rls/h2-policy-rewrite.mjs policies.json <policies-out.sql> <equivalence-out.sql>
//
// policies-out.sql: DROP POLICY + CREATE POLICY for every policy whose text changes, with the same
//   name, command, roles, PERMISSIVE/RESTRICTIVE and WITH CHECK. It goes into the migration after
//   the private helper functions.
// equivalence-out.sql: one row per (policy, USING/CHECK) that compares the old and new
//   expression, row by row, for every persona. Run it inside a transaction that only creates the
//   private helpers (scripts/sql/20261213120000-equivalence.sql), never the policies.
//
// The rewrite is a list of exact text patterns over pg_policies' deparsed text. Anything the
// patterns do not recognise is left as it is, and the script fails if a forbidden construct
// (nested teachers/families/students subqueries, helpers that take a user id) survives.
import { readFileSync, writeFileSync } from "node:fs";

const UID = String.raw`(?:auth\.uid\(\)|\( SELECT auth\.uid\(\) AS uid\))`;
const REF = String.raw`([a-z_]+(?:\.[a-z_]+)?)`; // column or alias.column
const S = String.raw`\s+`;

const inSet = (expr, fn) => `(${expr} IN ( SELECT private.${fn}()))`;

// Order matters: whole EXISTS shapes first, then helper calls, then auth.uid() / is_admin().
const RULES = [
  // ---- teachers (H2 root cause: the teachers RLS evaluated helpers on every row) ----
  {
    name: "sta JOIN teachers by assignment (+ school)",
    re: new RegExp(
      String.raw`EXISTS \( SELECT 1${S}FROM \(subject_teacher_assignments sta${S}JOIN teachers t ON \(\(t\.id = sta\.teacher_id\)\)\)${S}WHERE \(\(sta\.id = ${REF}\) AND \(sta\.school_id = ${REF}\) AND \(t\.user_id = ${UID}\)\)\)`,
      "g",
    ),
    to: (_, a, s) => `((${a}, ${s}) IN ( SELECT a.id, a.school_id FROM private.my_teacher_assignments() a))`,
  },
  {
    name: "sta JOIN teachers by assignment",
    re: new RegExp(
      String.raw`EXISTS \( SELECT 1${S}FROM \(subject_teacher_assignments sta${S}JOIN teachers t ON \(\(t\.id = sta\.teacher_id\)\)\)${S}WHERE \(\(sta\.id = ${REF}\) AND \(t\.user_id = ${UID}\)\)\)`,
      "g",
    ),
    to: (_, a) => inSet(a, "my_teacher_assignment_ids"),
  },
  {
    name: "teachers by school",
    re: new RegExp(
      String.raw`EXISTS \( SELECT 1${S}FROM teachers t${S}WHERE \(\(t\.user_id = ${UID}\) AND \(t\.school_id = ${REF}\)\)\)`,
      "g",
    ),
    to: (_, s) => inSet(s, "my_teacher_school_ids"),
  },
  {
    name: "teachers by id",
    re: new RegExp(
      String.raw`EXISTS \( SELECT 1${S}FROM teachers t${S}WHERE \(\((?:t\.user_id = ${UID}\) AND \(t\.id = ${REF}|t\.id = ${REF}\) AND \(t\.user_id = ${UID})\)\)\)`,
      "g",
    ),
    to: (_, a, b) => inSet(a || b, "my_teacher_ids"),
  },
  {
    // attendance_records: "the" school of the teacher. LIMIT 1 kept as it was; no user has
    // two teacher rows today (checked 2026-12-13).
    name: "teacher school scalar",
    re: new RegExp(
      String.raw`\( SELECT teachers\.school_id${S}FROM teachers${S}WHERE \(teachers\.user_id = ${UID}\)${S}LIMIT 1\)`,
      "g",
    ),
    to: () => `( SELECT x.school_id FROM private.my_teacher_school_ids() x(school_id) LIMIT 1)`,
  },
  // ---- families / students (same nested-RLS shape for representatives) ----
  {
    name: "family_schools JOIN families by school",
    re: new RegExp(
      String.raw`EXISTS \( SELECT 1${S}FROM \(family_schools fs${S}JOIN families f ON \(\(f\.id = fs\.family_id\)\)\)${S}WHERE \(\(fs\.school_id = ${REF}\) AND \(f\.user_id = ${UID}\)\)\)`,
      "g",
    ),
    to: (_, s) => inSet(s, "my_family_school_ids"),
  },
  {
    name: "students JOIN families by student",
    re: new RegExp(
      String.raw`EXISTS \( SELECT 1${S}FROM \((?:students s${S}JOIN families f ON \(\(f\.id = s\.family_id\)\)|families f${S}JOIN students s ON \(\(s\.family_id = f\.id\)\))\)${S}WHERE \(\(s\.id = ${REF}\) AND \(f\.user_id = ${UID}\)\)\)`,
      "g",
    ),
    to: (_, s) => inSet(s, "my_children_ids"),
  },
  {
    name: "representatives JOIN families by representative",
    re: new RegExp(
      String.raw`EXISTS \( SELECT 1${S}FROM \(representatives r${S}JOIN families f ON \(\(f\.id = r\.family_id\)\)\)${S}WHERE \(\(r\.id = ${REF}\) AND \(f\.user_id = ${UID}\)\)\)`,
      "g",
    ),
    to: (_, r) => inSet(r, "my_representative_ids"),
  },
  {
    name: "submissions JOIN students JOIN families by submission",
    re: new RegExp(
      String.raw`EXISTS \( SELECT 1${S}FROM \(\(classroom_submissions sub${S}JOIN students s ON \(\(s\.id = sub\.student_id\)\)\)${S}JOIN families f ON \(\(f\.id = s\.family_id\)\)\)${S}WHERE \(\(sub\.id = ${REF}\) AND \(f\.user_id = ${UID}\)\)\)`,
      "g",
    ),
    to: (_, id) =>
      `EXISTS ( SELECT 1 FROM classroom_submissions sub WHERE ((sub.id = ${id}) AND (sub.student_id IN ( SELECT private.my_children_ids()))))`,
  },
  {
    // classroom_config: same joins as representative_child_in_assignment, under RLS (a subset).
    name: "sta JOIN enrollments JOIN students JOIN families by assignment",
    re: new RegExp(
      String.raw`EXISTS \( SELECT 1${S}FROM \(\(\(subject_teacher_assignments sta${S}JOIN enrollments e ON \(\(\(e\.section_id = sta\.section_id\) AND \(e\.school_year_id = sta\.school_year_id\)\)\)\)${S}JOIN students s ON \(\(s\.id = e\.student_id\)\)\)${S}JOIN families f ON \(\(f\.id = s\.family_id\)\)\)${S}WHERE \(\(sta\.id = ${REF}\) AND \(f\.user_id = ${UID}\)\)\)`,
      "g",
    ),
    to: (_, a) => inSet(a, "my_children_assignment_ids"),
  },
  {
    name: "families by id",
    re: new RegExp(
      String.raw`EXISTS \( SELECT 1${S}FROM families(?: f)?${S}WHERE \(\((?:f|families)\.id = ${REF}\) AND \((?:f|families)\.user_id = ${UID}\)\)\)`,
      "g",
    ),
    to: (_, id) => inSet(id, "my_family_ids"),
  },
  // ---- helper calls (S4: nothing receives a user id any more) ----
  { name: "representative_child_in_assignment", re: new RegExp(String.raw`representative_child_in_assignment\(${UID}, ${REF}\)`, "g"), to: (_, a) => inSet(a, "my_children_assignment_ids") },
  { name: "representative_child_in_gcrp_assignment", re: new RegExp(String.raw`representative_child_in_gcrp_assignment\(${UID}, ${REF}\)`, "g"), to: (_, a) => inSet(a, "my_children_gcrp_assignment_ids") },
  { name: "representative_owns_student", re: new RegExp(String.raw`representative_owns_student\(${UID}, ${REF}\)`, "g"), to: (_, s) => inSet(s, "my_children_ids") },
  { name: "teacher_owns_assignment", re: new RegExp(String.raw`teacher_owns_assignment\(${UID}, ${REF}\)`, "g"), to: (_, a) => inSet(a, "my_teacher_assignment_ids") },
  { name: "user_shares_school", re: new RegExp(String.raw`user_shares_school\(${UID}, ${REF}\)`, "g"), to: (_, s) => inSet(s, "my_staff_school_ids") },
  { name: "is_school_owner", re: new RegExp(String.raw`is_school_owner\(${UID}, ${REF}\)`, "g"), to: (_, s) => inSet(s, "my_owned_school_ids") },
  {
    name: "user_has_permission",
    re: new RegExp(String.raw`user_has_permission\(${UID}, ${REF}, ('[a-z_.]+'::text)\)`, "g"),
    to: (_, s, key) => `(${s} IN ( SELECT private.my_permission_school_ids(${key})))`,
  },
  { name: "user_has_school_access_to_family", re: new RegExp(String.raw`user_has_school_access_to_family\(${UID}, ${REF}\)`, "g"), to: (_, f) => inSet(f, "staff_family_ids") },
  { name: "user_has_school_access_to_student", re: new RegExp(String.raw`user_has_school_access_to_student\(${UID}, ${REF}\)`, "g"), to: (_, s) => inSet(s, "staff_student_ids") },
  { name: "teaches_my_children", re: new RegExp(String.raw`\bteaches_my_children\(${REF}\)`, "g"), to: (_, t) => inSet(t, "my_children_teacher_ids") },
  { name: "teacher_can_view_student", re: new RegExp(String.raw`\bteacher_can_view_student\(${REF}\)`, "g"), to: (_, s) => inSet(s, "my_teacher_student_ids") },
  {
    name: "is_school_staff_or_teacher",
    re: new RegExp(String.raw`\bis_school_staff_or_teacher\(${REF}\)`, "g"),
    to: (_, s) => `(${inSet(s, "my_staff_school_ids")} OR ${inSet(s, "my_teacher_school_ids")})`,
  },
  { name: "is_school_teacher", re: new RegExp(String.raw`\bis_school_teacher\(${REF}\)`, "g"), to: (_, s) => inSet(s, "my_teacher_school_ids") },
  { name: "is_school_staff", re: new RegExp(String.raw`\bis_school_staff\(${REF}\)`, "g"), to: (_, s) => inSet(s, "my_staff_school_ids") },
  { name: "is_school_family", re: new RegExp(String.raw`\bis_school_family\(${REF}\)`, "g"), to: (_, s) => inSet(s, "my_family_school_ids") },
];

// Evaluated once per statement instead of once per row.
const WRAP_UID = "( SELECT auth.uid() AS uid)";
const WRAP_ADMIN = "( SELECT is_admin() AS is_admin)";

function rewrite(expr, hits) {
  if (expr == null) return expr;
  let out = expr;
  for (const rule of RULES) {
    out = out.replace(rule.re, (...m) => {
      hits[rule.name] = (hits[rule.name] || 0) + 1;
      return rule.to(...m);
    });
  }
  out = out.split(WRAP_UID).map((part) => part.replace(/\bauth\.uid\(\)/g, WRAP_UID)).join(WRAP_UID);
  out = out.split(WRAP_ADMIN).map((part) => part.replace(/\bis_admin\(\)/g, WRAP_ADMIN)).join(WRAP_ADMIN);
  return out;
}

// Constructs that must not survive in any policy after the rewrite.
const FORBIDDEN = [
  /\bFROM \(?teachers\b/, /JOIN teachers\b/, /\bFROM \(?families\b/, /JOIN families\b/,
  /\bFROM \(?students s\b/, /JOIN students\b/,
  /\b(has_role|has_permission|user_has_permission|is_school_owner|user_school_id|user_shares_school|user_is_student|teacher_owns_assignment|representative_child_in_assignment|representative_child_in_gcrp_assignment|representative_owns_student|student_in_assignment|user_has_school_access_to_family|user_has_school_access_to_student|teaches_my_children|is_school_teacher|is_school_staff|is_school_staff_or_teacher|is_school_family|teacher_can_view_student)\(/,
];

const ident = (s) => `"${s.replace(/"/g, '""')}"`;
const lit = (s) => `'${s.replace(/'/g, "''")}'`;
const rolesSql = (roles) => roles.replace(/^\{|\}$/g, "").split(",").map((r) => (r === "public" ? "public" : ident(r))).join(", ");

const [dumpPath, policiesOut, equivalenceOut] = process.argv.slice(2);
if (!dumpPath || !policiesOut || !equivalenceOut) {
  console.error("Usage: node scripts/rls/h2-policy-rewrite.mjs <policies.json> <policies-out.sql> <equivalence-out.sql>");
  process.exit(1);
}
const dump = JSON.parse(readFileSync(dumpPath, "utf8"));
const policies = Array.isArray(dump) && dump[0]?.json_agg ? dump[0].json_agg : dump;

const hits = {};
const changed = [];
const problems = [];
for (const p of policies) {
  // module_gate_* are the RESTRICTIVE module switches (docs/desc/19-modulos.md): untouched.
  if (p.permissive !== "PERMISSIVE") continue;
  const qual = rewrite(p.qual, hits);
  const check = rewrite(p.with_check, hits);
  if (qual === p.qual && check === p.with_check) continue;
  for (const e of [qual, check]) {
    if (e && FORBIDDEN.some((re) => re.test(e))) problems.push(`${p.tablename} / ${p.policyname}: ${e}`);
  }
  changed.push({ ...p, newQual: qual, newCheck: check });
}
if (problems.length) {
  console.error("Forbidden constructs survived the rewrite:\n" + problems.join("\n"));
  process.exit(1);
}

let sql = "";
for (const p of changed) {
  sql += `DROP POLICY ${ident(p.policyname)} ON public.${ident(p.tablename)};\n`;
  sql += `CREATE POLICY ${ident(p.policyname)} ON public.${ident(p.tablename)} AS PERMISSIVE FOR ${p.cmd} TO ${rolesSql(p.roles)}`;
  if (p.newQual != null) sql += `\n  USING (${p.newQual})`;
  if (p.newCheck != null) sql += `\n  WITH CHECK (${p.newCheck})`;
  sql += ";\n\n";
}
writeFileSync(policiesOut, sql);

// Equivalence: for each changed expression, count rows where old and new disagree, per persona.
// Runs as the table owner (no RLS on the outer table), so it covers rows the persona cannot
// SELECT too (what UPDATE/DELETE/INSERT checks see). Nested subqueries in the OLD expressions are
// also evaluated without RLS here; docs/RENDIMIENTO.md §8.2 shows why that does not change them.
let eq = "";
for (const p of changed) {
  for (const [kind, oldE, newE] of [["using", p.qual, p.newQual], ["check", p.with_check, p.newCheck]]) {
    if (oldE == null || oldE === newE) continue;
    eq += `insert into eq_result select ${lit(p.tablename)}, ${lit(p.policyname)}, '${kind}', current_setting('eq.persona'), count(*), count(*) filter (where coalesce((${oldE}), false) is distinct from coalesce((${newE}), false)), count(*) filter (where coalesce((${oldE}), false)) from public.${ident(p.tablename)};\n`;
  }
}
writeFileSync(equivalenceOut, eq);

console.log(`policies: ${policies.length}, rewritten: ${changed.length}`);
console.log("rule hits:", JSON.stringify(hits, null, 1));

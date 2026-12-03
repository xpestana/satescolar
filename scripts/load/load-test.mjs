// Read-only load test against the real API path (PostgREST + RLS), as demo-school users.
// Results and method: docs/RENDIMIENTO.md §9.
//
// Usage: node scripts/load/load-test.mjs [stages] [secondsPerStage]
//   stages: comma-separated concurrent virtual users, default "2,5,10,20,40"; 90 s each by default
//   (CPU metrics refresh about once a minute, so shorter stages give no CPU figure)
//
// - Only GET requests and the stable RPC get_my_context: nothing is written to school data.
//   get_delinquent_students and get_all_balances_for_family are left out on purpose: they are
//   volatile and rebuild balances on every call (H1), so under load they would write.
// - Sessions come from a magic link minted with the service-role key (same method as the
//   impersonate-user Edge Function), only for users of the demo school. No password is used, no
//   email is sent. Each session is logged out (scope=local) at the end.
// - Each virtual user loops without think time: it opens a "page" (its requests in parallel, like
//   React Query on mount), waits for all of them and opens the next one. So N virtual users are
//   far more than N real users, who pause 10–20 s between pages.
// - Stops early when a stage has more than 10 % errors, a p95 above 8 s (statement_timeout) or
//   the database CPU at 95 % or more.
// - Tokens and keys are never printed.
import { readFileSync, writeFileSync } from "node:fs";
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
const URL_BASE = env.VITE_SUPABASE_URL;
const ANON = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;

const SCHOOL = "d743589d-6a26-474e-8cad-873909885851"; // U. E. Colegio Demo
const YEAR = "83f2890a-4f10-4faf-b8af-8f2847c5f1e5";
const ASSIGNMENT = "a9b3a5be-bb3f-4ada-b16a-da105ffcef8c"; // teacher_demo_a, 91 grades
const REP_FAMILY = "0717ea38-3cee-4025-a501-727c2c98c158";

const get = (path, count = false) => ({ method: "GET", path, count });
const rpc = (name, body = {}) => ({ method: "POST", path: `rpc/${name}`, body });
const common = [
  rpc("get_my_context"),
  get(`schools?select=id,name,logo_url&id=eq.${SCHOOL}`),
  get(`school_years?select=*&school_id=eq.${SCHOOL}`),
];

// Pages modelled on the most expensive real queries (RENDIMIENTO.md §7).
const PERSONAS = [
  {
    name: "staff",
    userId: "709064e4-9a70-4de7-b01f-0403f02acedd",
    weight: 3,
    pages: [
      [...common, get(`school_subjects?select=*&school_id=eq.${SCHOOL}`)],
      [...common, get(`student_schools?select=student_id,students(*)&school_id=eq.${SCHOOL}`)],
      [...common, get(`final_grades?select=*&school_id=eq.${SCHOOL}&momento=eq.0`)],
      [...common, get(`student_concept_balances?select=*&school_id=eq.${SCHOOL}&school_year_id=eq.${YEAR}`)],
    ],
  },
  {
    name: "teacher",
    userId: "6e4b0281-8545-45a2-a073-c8e702b739bb",
    weight: 3,
    pages: [
      [...common, get("subject_teacher_assignments?select=*,school_subjects(*)")],
      [...common, get(`student_grades?select=*&assignment_id=eq.${ASSIGNMENT}`, true)],
    ],
  },
  {
    name: "representative",
    userId: "857d1b23-bfa9-4793-9d2f-7f67bb127264",
    weight: 4,
    pages: [
      [...common, get(`families?select=*&id=eq.${REP_FAMILY}`), get("students?select=*")],
      [...common, get(`student_concept_balances?select=*&school_year_id=eq.${YEAR}`)],
    ],
  },
];

async function json(response) {
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

async function openSession(userId) {
  const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" };
  const user = await json(await fetch(`${URL_BASE}/auth/v1/admin/users/${userId}`, { headers: admin }));
  const link = await json(
    await fetch(`${URL_BASE}/auth/v1/admin/generate_link`, {
      method: "POST",
      headers: admin,
      body: JSON.stringify({ type: "magiclink", email: user.email }),
    }),
  );
  const session = await json(
    await fetch(`${URL_BASE}/auth/v1/verify`, {
      method: "POST",
      headers: { apikey: ANON, "Content-Type": "application/json" },
      body: JSON.stringify({ type: "magiclink", token_hash: link.hashed_token ?? link.properties?.hashed_token }),
    }),
  );
  return session.access_token;
}

async function closeSession(token) {
  await fetch(`${URL_BASE}/auth/v1/logout?scope=local`, {
    method: "POST",
    headers: { apikey: ANON, Authorization: `Bearer ${token}` },
  });
}

async function call(token, req) {
  const headers = { apikey: ANON, Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  if (req.count) headers.Prefer = "count=exact";
  const started = performance.now();
  let status;
  try {
    const response = await fetch(`${URL_BASE}/rest/v1/${req.path}`, {
      method: req.method,
      headers,
      body: req.body ? JSON.stringify(req.body) : undefined,
    });
    await response.arrayBuffer();
    status = response.status;
  } catch {
    status = "network";
  }
  const key = req.path.replace(/[?(].*$/, "");
  return { key, ms: performance.now() - started, ok: typeof status === "number" && status < 400, status };
}

// Server-side view, so the numbers are not just network time from this machine.
// CPU: Supabase's privileged metrics endpoint (node_exporter). DB time: pg_stat_statements deltas
// for the `authenticated` role, read through the Management API in a READ ONLY transaction.
async function serverSample() {
  const sample = { at: Date.now() };
  try {
    const auth = Buffer.from(`service_role:${SERVICE}`).toString("base64");
    const text = await (
      await fetch(`${URL_BASE}/customer/v1/privileged/metrics`, { headers: { Authorization: `Basic ${auth}` } })
    ).text();
    let idle = 0;
    let total = 0;
    for (const line of text.split("\n")) {
      const m = line.match(/^node_cpu_seconds_total\{.*mode="(\w+)".*\} (\S+)$/);
      if (!m) continue;
      total += Number(m[2]);
      if (m[1] === "idle") idle += Number(m[2]);
    }
    sample.cpu = { idle, total };
    const mem = text.match(/^node_memory_MemAvailable_bytes\{.*\} (\S+)$/m);
    if (mem) sample.memAvailableMb = Math.round(Number(mem[1]) / 1048576);
  } catch {}
  try {
    const response = await fetch(
      `https://api.supabase.com/v1/projects/${env.VITE_SUPABASE_PROJECT_ID}/database/query`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `begin transaction read only;
            select sum(s.calls)::bigint calls, sum(s.total_exec_time) ms,
              (select count(*) from pg_stat_activity where state = 'active') active
            from pg_stat_statements s join pg_roles r on r.oid = s.userid where r.rolname = 'authenticated';`,
        }),
      },
    );
    const [row] = await response.json();
    sample.db = { calls: Number(row.calls), ms: Number(row.ms), active: Number(row.active) };
  } catch {}
  return sample;
}

function serverDelta(before, after) {
  const out = {};
  if (before.cpu && after.cpu) {
    const total = after.cpu.total - before.cpu.total;
    out.cpuPercent = total > 0 ? Math.round(100 * (1 - (after.cpu.idle - before.cpu.idle) / total)) : null;
  }
  if (after.memAvailableMb != null) out.memAvailableMb = after.memAvailableMb;
  if (before.db && after.db) {
    const calls = after.db.calls - before.db.calls;
    out.dbCalls = calls;
    out.dbMsPerCall = calls > 0 ? +((after.db.ms - before.db.ms) / calls).toFixed(1) : null;
  }
  return out;
}

const percentile =(sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : 0);

async function runStage(vus, seconds, tokens) {
  const results = [];
  let pages = 0;
  const deadline = Date.now() + seconds * 1000;
  const weighted = PERSONAS.flatMap((p) => Array(p.weight).fill(p));
  const vu = async (i) => {
    let n = i;
    while (Date.now() < deadline) {
      const persona = weighted[n++ % weighted.length];
      const page = persona.pages[n % persona.pages.length];
      results.push(...(await Promise.all(page.map((req) => call(tokens[persona.name], req)))));
      pages++;
    }
  };
  const started = performance.now();
  await Promise.all(Array.from({ length: vus }, (_, i) => vu(i)));
  const elapsed = (performance.now() - started) / 1000;

  const ms = results.map((r) => r.ms).sort((a, b) => a - b);
  const errors = results.filter((r) => !r.ok);
  const byKey = {};
  for (const r of results) (byKey[r.key] ??= []).push(r.ms);
  const perEndpoint = Object.fromEntries(
    Object.entries(byKey).map(([k, v]) => {
      v.sort((a, b) => a - b);
      return [k, { n: v.length, p50: Math.round(percentile(v, 0.5)), p95: Math.round(percentile(v, 0.95)) }];
    }),
  );
  const statusCounts = {};
  for (const e of errors) statusCounts[`${e.key} ${e.status}`] = (statusCounts[`${e.key} ${e.status}`] ?? 0) + 1;
  return {
    vus,
    seconds: Math.round(elapsed),
    pagesPerSec: +(pages / elapsed).toFixed(1),
    reqPerSec: +(results.length / elapsed).toFixed(1),
    p50: Math.round(percentile(ms, 0.5)),
    p95: Math.round(percentile(ms, 0.95)),
    p99: Math.round(percentile(ms, 0.99)),
    errorRate: +(errors.length / Math.max(1, results.length)).toFixed(3),
    statusCounts,
    perEndpoint,
  };
}

const stages = (process.argv[2] ?? "2,5,10,20,40").split(",").map(Number);
const seconds = Number(process.argv[3] ?? 90);

const tokens = {};
for (const p of PERSONAS) tokens[p.name] = await openSession(p.userId);
console.log(`Sessions opened for: ${Object.keys(tokens).join(", ")}`);

const report = [];
const idleBefore = await serverSample();
await new Promise((resolve) => setTimeout(resolve, 65_000)); // CPU metrics refresh about once a minute
const idle = serverDelta(idleBefore, await serverSample());
console.log(`Idle server: CPU ${idle.cpuPercent} %, free RAM ${idle.memAvailableMb} MB`);
try {
  for (const vus of stages) {
    const before = await serverSample();
    const r = await runStage(vus, seconds, tokens);
    r.server = serverDelta(before, await serverSample());
    report.push(r);
    console.log(
      `VUs ${r.vus}: ${r.pagesPerSec} pages/s, ${r.reqPerSec} req/s, p50 ${r.p50} ms, p95 ${r.p95} ms, p99 ${r.p99} ms, errors ${(r.errorRate * 100).toFixed(1)} % | server CPU ${r.server.cpuPercent} %, DB ${r.server.dbMsPerCall} ms/call, free RAM ${r.server.memAvailableMb} MB`,
      Object.keys(r.statusCounts).length ? r.statusCounts : "",
    );
    if (r.errorRate > 0.1 || r.p95 > 8000 || r.server.cpuPercent >= 95) {
      console.log("Stopping: error, latency or CPU limit reached.");
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 30_000)); // let the database settle
  }
} finally {
  for (const token of Object.values(tokens)) await closeSession(token);
  console.log("Sessions closed.");
}

const out = process.env.LOAD_REPORT;
if (out) writeFileSync(out, JSON.stringify(report, null, 2));
for (const r of report) {
  console.log(`\nVUs ${r.vus} per endpoint (n, p50, p95 ms):`);
  console.table(r.perEndpoint);
}

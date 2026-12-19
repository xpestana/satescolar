// Shared helpers for the Supabase Management API scripts (no CLI needed, works on Windows).
// See docs/ENTORNO-DEV.md.
//
// Targets:
//   --target=dev   (default) project SUPABASE_DEV_PROJECT_ID with SUPABASE_DEV_ACCESS_TOKEN (.env.dev)
//   --target=prod  project VITE_SUPABASE_PROJECT_ID with SUPABASE_ACCESS_TOKEN (.env); every script that
//                  writes refuses prod unless --confirm-prod is passed.
//
// .env and .env.dev are looked up from the current folder upwards, so the scripts also work from a
// git worktree under .claude/worktrees/ (the files live only in the main checkout).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PROD_REF = "hqiqvegpyxsshxkdyigs";
export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

export function findUp(name, from = process.cwd()) {
  let dir = resolve(from);
  for (;;) {
    const candidate = join(dir, name);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function parseEnvFile(path) {
  if (!path || !existsSync(path)) return {};
  return Object.fromEntries(
    readFileSync(path, "utf8")
      .split(/\r?\n/)
      .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
      .map((line) => {
        const i = line.indexOf("=");
        return [line.slice(0, i), line.slice(i + 1).trim().replace(/^"|"$/g, "")];
      }),
  );
}

export function envFilePath(name) {
  return findUp(name, REPO_ROOT) ?? findUp(name);
}

export function parseArgs(argv = process.argv.slice(2)) {
  const flags = {};
  const positional = [];
  for (const arg of argv) {
    const m = arg.match(/^--([a-z-]+)(?:=(.*))?$/);
    if (m) flags[m[1]] = m[2] ?? true;
    else positional.push(arg);
  }
  return { flags, positional };
}

// Resolves { target, ref, token, env } and enforces the prod guard.
export function resolveTarget(flags, { writes = true } = {}) {
  const target = flags.target ?? "dev";
  const prodEnv = parseEnvFile(envFilePath(".env"));
  const devEnv = parseEnvFile(envFilePath(".env.dev"));
  if (target === "dev") {
    const ref = devEnv.SUPABASE_DEV_PROJECT_ID;
    const token = devEnv.SUPABASE_DEV_ACCESS_TOKEN;
    if (!token) fail("Falta SUPABASE_DEV_ACCESS_TOKEN en .env.dev (ver .env.dev.example).");
    if (ref && ref === PROD_REF) fail("SUPABASE_DEV_PROJECT_ID apunta a producción. Corrige .env.dev.");
    if (token && token === prodEnv.SUPABASE_ACCESS_TOKEN)
      fail("SUPABASE_DEV_ACCESS_TOKEN es el mismo token de producción. Usa el token de la cuenta de dev.");
    return { target, ref, token, env: devEnv };
  }
  if (target === "prod") {
    if (writes && !flags["confirm-prod"])
      fail("Esto escribe en PRODUCCIÓN. Repite con --confirm-prod solo con el OK del responsable.");
    return {
      target,
      ref: prodEnv.VITE_SUPABASE_PROJECT_ID,
      token: prodEnv.SUPABASE_ACCESS_TOKEN,
      env: prodEnv,
    };
  }
  fail(`--target debe ser dev o prod (recibí ${target}).`);
}

export function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

export async function api(token, method, path, body, { raw = false } = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  let payload = body;
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(`https://api.supabase.com${path}`, { method, headers, body: payload });
  const text = await res.text();
  if (raw) return { status: res.status, ok: res.ok, text };
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${text.slice(0, 2000)}`);
  return text ? JSON.parse(text) : null;
}

// Runs SQL through the Management API. Returns the rows of the last statement.
export async function sql(token, ref, query, { readOnly = false } = {}) {
  const q = readOnly ? `begin transaction read only;\n${query}\n;` : query;
  return api(token, "POST", `/v1/projects/${ref}/database/query`, { query: q });
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

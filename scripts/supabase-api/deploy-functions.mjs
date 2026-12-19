// Publishes Edge Functions from supabase/functions through the Management API (no CLI).
// Sends index.ts plus every relative import (transitively, _shared/ included). verify_jwt comes from
// supabase/config.toml; a function missing there is refused. See docs/ENTORNO-DEV.md.
//
//   node scripts/supabase-api/deploy-functions.mjs                    # all functions, dev
//   node scripts/supabase-api/deploy-functions.mjs send-email create-family
//   node scripts/supabase-api/deploy-functions.mjs --target=prod --confirm-prod send-email
// In prod, name the functions explicitly (never "all") and only with the owner's OK.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";
import { REPO_ROOT, api, fail, parseArgs, resolveTarget } from "./lib.mjs";

const { flags, positional } = parseArgs();
const { target, ref, token } = resolveTarget(flags);
if (!ref) fail("No hay proyecto destino (SUPABASE_DEV_PROJECT_ID vacío).");
if (target === "prod" && !positional.length) fail("En producción nombra las funciones a publicar.");

const fnRoot = join(REPO_ROOT, "supabase", "functions");
const toml = readFileSync(join(REPO_ROOT, "supabase", "config.toml"), "utf8");
const verifyJwt = {};
for (const m of toml.matchAll(/\[functions\.([a-z0-9-]+)\]\s*\r?\n\s*verify_jwt\s*=\s*(true|false)/g))
  verifyJwt[m[1]] = m[2] === "true";

const all = readdirSync(fnRoot).filter((d) => !d.startsWith("_") && existsSync(join(fnRoot, d, "index.ts")));
const slugs = positional.length ? positional : all;
for (const s of slugs) {
  if (!all.includes(s)) fail(`No existe supabase/functions/${s}/index.ts`);
  if (!(s in verifyJwt)) fail(`Falta [functions.${s}] verify_jwt en supabase/config.toml.`);
}

const IMPORT_RE = /(?:import|export)\s[^'"]*?from\s*["'](\.{1,2}\/[^"']+)["']|import\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g;
function collect(entry) {
  const seen = new Set();
  const stack = [entry];
  while (stack.length) {
    const file = stack.pop();
    if (seen.has(file)) continue;
    if (!existsSync(file)) fail(`Import no encontrado: ${relative(REPO_ROOT, file)}`);
    seen.add(file);
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(IMPORT_RE)) stack.push(resolve(dirname(file), m[1] ?? m[2]));
  }
  return [...seen];
}

for (const slug of slugs) {
  const files = collect(join(fnRoot, slug, "index.ts"));
  const form = new FormData();
  form.append(
    "metadata",
    JSON.stringify({ name: slug, entrypoint_path: `functions/${slug}/index.ts`, verify_jwt: verifyJwt[slug] }),
  );
  for (const f of files) {
    const name = posix.join("functions", relative(fnRoot, f).split("\\").join("/"));
    form.append("file", new Blob([readFileSync(f)], { type: "application/typescript" }), name);
  }
  const res = await api(token, "POST", `/v1/projects/${ref}/functions/deploy?slug=${slug}`, form, { raw: true });
  if (!res.ok) fail(`${slug}: ${res.status} ${res.text.slice(0, 800)}`);
  const v = JSON.parse(res.text).version;
  console.log(`  ✓ ${slug} v${v} (${files.length} archivos, verify_jwt=${verifyJwt[slug]})`);
}
console.log(`Publicadas ${slugs.length} funciones en ${target} (${ref}).`);

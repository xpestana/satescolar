// Uploads tutorial videos/images to the public "tutorials" Storage bucket (docs/desc/22-tutoriales.md).
//
//   node scripts/supabase-api/upload-tutorial-media.mjs <local-file> <bucket-path> [<local-file> <bucket-path> …]
//   node scripts/supabase-api/upload-tutorial-media.mjs --target=prod --confirm-prod <local-file> <bucket-path>
//
// <bucket-path> is what goes in tutorials.steps[].video_path, e.g. school/welcome/01-anos.mp4.
// The service_role key is fetched through the Management API for this run only: never printed or saved.
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { api, fail, parseArgs, resolveTarget } from "./lib.mjs";

const MIME = { ".mp4": "video/mp4", ".webm": "video/webm", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };
const BUCKET = "tutorials";
const SAFE_PATH = /^[a-z0-9][a-z0-9/_-]*\.[a-z0-9]+$/;

const { flags, positional } = parseArgs();
if (positional.length === 0 || positional.length % 2 !== 0)
  fail("Uso: upload-tutorial-media.mjs <archivo-local> <ruta-en-bucket> [más pares…]");

const { target, ref, token } = resolveTarget(flags);
const keys = await api(token, "GET", `/v1/projects/${ref}/api-keys?reveal=true`);
const serviceKey = keys.find((k) => k.name === "service_role")?.api_key;
if (!serviceKey) fail("No encontré la clave service_role del proyecto.");

for (let i = 0; i < positional.length; i += 2) {
  const [file, path] = [positional[i], positional[i + 1]];
  if (!SAFE_PATH.test(path)) fail(`Ruta no válida: ${path} (minúsculas, números, - _ / y extensión).`);
  const type = MIME[extname(path).toLowerCase()];
  if (!type) fail(`Extensión no permitida: ${path}`);
  const body = await readFile(file);
  const res = await fetch(`https://${ref}.supabase.co/storage/v1/object/${BUCKET}/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${serviceKey}`, "Content-Type": type, "x-upsert": "true", "Cache-Control": "max-age=604800" },
    body,
  });
  if (!res.ok) fail(`${path} → ${res.status}: ${(await res.text()).slice(0, 500)}`);
  console.log(`✓ ${target} ${path} (${(body.length / 1048576).toFixed(1)} MB)`);
  console.log(`  https://${ref}.supabase.co/storage/v1/object/public/${BUCKET}/${path}`);
}

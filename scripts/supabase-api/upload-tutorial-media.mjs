// Uploads tutorial videos/images to AWS S3 (docs/desc/22-tutoriales.md). Dev and prod read
// the same files, so one upload updates both: no --target here.
//
//   node scripts/supabase-api/upload-tutorial-media.mjs [--env=<file>] <local-file> <path> [<local-file> <path> …]
//
// <path> is what goes in tutorials.steps[].video_path, e.g. school/welcome/01-anos.mp4; the object
// lands at s3://<bucket>/tutorials/<path>. AWS keys come from the environment or from the .env file
// (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION, AWS_S3_BUCKET): never printed or saved.
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { createHash, createHmac } from "node:crypto";
import { extname } from "node:path";
import { fail, parseArgs } from "./lib.mjs";

const MIME = { ".mp4": "video/mp4", ".webm": "video/webm", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };
const PREFIX = "tutorials";
const SAFE_PATH = /^[a-z0-9][a-z0-9/_-]*\.[a-z0-9]+$/;

const { flags, positional } = parseArgs();
if (positional.length === 0 || positional.length % 2 !== 0)
  fail("Uso: upload-tutorial-media.mjs [--env=<archivo>] <archivo-local> <ruta> [más pares…]");

const env = { ...readEnvFile(flags.env || ".env"), ...process.env };
const accessKey = env.AWS_ACCESS_KEY_ID?.trim();
const secretKey = env.AWS_SECRET_ACCESS_KEY?.trim();
const region = env.AWS_REGION?.trim();
const bucket = env.AWS_S3_BUCKET?.trim();
if (!accessKey || !secretKey || !region || !bucket)
  fail("Faltan AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION o AWS_S3_BUCKET (entorno o --env=<archivo>).");
if (!/^[a-z0-9-]+$/.test(region) || !/^[a-z0-9.-]+$/.test(bucket)) fail("AWS_REGION o AWS_S3_BUCKET no válidos.");
const host = `${bucket}.s3.${region}.amazonaws.com`;

for (let i = 0; i < positional.length; i += 2) {
  const [file, path] = [positional[i], positional[i + 1]];
  if (!SAFE_PATH.test(path) || path.split("/").includes("..")) fail(`Ruta no válida: ${path} (minúsculas, números, - _ / y extensión).`);
  const type = MIME[extname(path).toLowerCase()];
  if (!type) fail(`Extensión no permitida: ${path}`);
  const body = await readFile(file);
  const key = `/${PREFIX}/${path}`;
  const headers = signedPut(key, body, { "content-type": type, "cache-control": "public, max-age=604800" });
  const res = await fetch(`https://${host}${key}`, { method: "PUT", headers, body });
  if (!res.ok) fail(`${path} → ${res.status}: ${(await res.text()).slice(0, 500)}`);
  console.log(`✓ s3 ${path} (${(body.length / 1048576).toFixed(1)} MB)`);
  console.log(`  https://${host}${key}`);
}

function readEnvFile(file) {
  if (!existsSync(file)) return {};
  const out = {};
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return out;
}

/** AWS Signature V4 headers for a PUT of `body` at `key` (already URL-safe: SAFE_PATH). */
function signedPut(key, body, extra) {
  const now = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = now.slice(0, 8);
  const hash = (d) => createHash("sha256").update(d).digest("hex");
  const hmac = (k, d) => createHmac("sha256", k).update(d).digest();
  const headers = { ...extra, host, "x-amz-content-sha256": hash(body), "x-amz-date": now };
  const names = Object.keys(headers).sort();
  const canonical = ["PUT", key, "", ...names.map((n) => `${n}:${headers[n]}`), "", names.join(";"), headers["x-amz-content-sha256"]].join("\n");
  const scope = `${day}/${region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", now, scope, hash(canonical)].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${secretKey}`, day), region), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(toSign).digest("hex");
  const { host: _h, ...send } = headers;
  return { ...send, Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${names.join(";")}, Signature=${signature}` };
}

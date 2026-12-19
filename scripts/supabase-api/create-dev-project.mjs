// Creates the dev Supabase project (free plan) in the dev account's organization and writes its
// ref, keys and a random database password into .env.dev. Run once. See docs/ENTORNO-DEV.md.
//
// Usage: node scripts/supabase-api/create-dev-project.mjs [--name=satescolar-dev] [--region=us-east-2]
// Needs SUPABASE_DEV_ACCESS_TOKEN in .env.dev (a token of the dev account, never the prod one).
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { api, envFilePath, fail, parseArgs, resolveTarget, sleep } from "./lib.mjs";

const { flags } = parseArgs();
const { token, ref: existing } = resolveTarget({ ...flags, target: "dev" });
if (existing) fail(`.env.dev ya tiene SUPABASE_DEV_PROJECT_ID=${existing}. No creo otro.`);

const name = flags.name ?? "satescolar-dev";
const region = flags.region ?? "us-east-2"; // same region as production

const orgs = await api(token, "GET", "/v1/organizations");
if (orgs.length !== 1) fail(`El token ve ${orgs.length} organizaciones; esperaba 1 (la de dev).`);
const projects = await api(token, "GET", "/v1/projects");
if (projects.some((p) => p.id === "hqiqvegpyxsshxkdyigs"))
  fail("Este token ve el proyecto de producción: no es la cuenta de dev.");

const dbPass = randomBytes(24).toString("base64url");
const project = await api(token, "POST", "/v1/projects", {
  name,
  organization_id: orgs[0].slug ?? orgs[0].id,
  region,
  db_pass: dbPass,
});
const ref = project.id ?? project.ref;
console.log(`Proyecto creado: ${name} (${ref}) en ${region}. Esperando a que esté listo...`);

const envPath = envFilePath(".env.dev");
const write = (pairs) => {
  let text = readFileSync(envPath, "utf8").replace(/\s*$/, "\n");
  for (const [k, v] of Object.entries(pairs)) {
    const line = `${k}=${v}`;
    text = new RegExp(`^${k}=.*$`, "m").test(text)
      ? text.replace(new RegExp(`^${k}=.*$`, "m"), line)
      : `${text}${line}\n`;
  }
  writeFileSync(envPath, text);
};
// Save ref and password first, so nothing is lost if the wait below fails.
write({ SUPABASE_DEV_PROJECT_ID: ref, SUPABASE_DEV_DB_PASSWORD: dbPass });

for (let i = 0; i < 60; i++) {
  const p = await api(token, "GET", `/v1/projects/${ref}`);
  if (p.status === "ACTIVE_HEALTHY") break;
  await sleep(10_000);
}

const keys = await api(token, "GET", `/v1/projects/${ref}/api-keys?reveal=true`);
const pick = (n) => keys.find((k) => k.name === n)?.api_key;
const anon = pick("anon");
const service = pick("service_role");
if (!anon || !service) fail("No encontré las claves anon/service_role del proyecto nuevo.");
write({
  VITE_SUPABASE_URL_DEV: `https://${ref}.supabase.co`,
  VITE_SUPABASE_PUBLISHABLE_KEY_DEV: anon,
  SUPABASE_DEV_SERVICE_ROLE_KEY: service,
});
console.log("Listo. .env.dev tiene el ref, la URL, las claves y la contraseña de la base (no se imprimen).");

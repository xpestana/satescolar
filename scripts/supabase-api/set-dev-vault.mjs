// Creates (or updates) the two Vault secrets the pg_cron jobs read in dev: project_url and
// service_role_key, both of the DEV project (values come from .env.dev and are not printed).
// See supabase/migrations/20260709130000_payroll_monthly_report_cron.sql and docs/ENTORNO-DEV.md.
//
//   node scripts/supabase-api/set-dev-vault.mjs
import { fail, resolveTarget, sql } from "./lib.mjs";

const dev = resolveTarget({ target: "dev" });
const url = dev.env.VITE_SUPABASE_URL_DEV;
const key = dev.env.SUPABASE_DEV_SERVICE_ROLE_KEY;
if (!dev.ref || !url || !key) fail("Faltan SUPABASE_DEV_PROJECT_ID, VITE_SUPABASE_URL_DEV o SUPABASE_DEV_SERVICE_ROLE_KEY en .env.dev.");
if (!url.includes(dev.ref)) fail("VITE_SUPABASE_URL_DEV no es la URL del proyecto dev.");

const q = (s) => `'${s.replace(/'/g, "''")}'`;
for (const [name, value] of [["project_url", url], ["service_role_key", key]]) {
  await sql(
    dev.token,
    dev.ref,
    `do $$ begin
       if exists (select 1 from vault.secrets where name = ${q(name)}) then
         perform vault.update_secret((select id from vault.secrets where name = ${q(name)}), ${q(value)});
       else
         perform vault.create_secret(${q(value)}, ${q(name)});
       end if;
     end $$;`,
  );
  console.log(`  ✓ vault: ${name}`);
}

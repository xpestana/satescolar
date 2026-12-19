// Copies production's Auth settings to dev (only behaviour and security settings: never SMTP, SMS,
// hooks, OAuth secrets or keys) and points Site URL / redirect URLs at the dev web.
// Production is only read. See docs/ENTORNO-DEV.md.
//
//   node scripts/supabase-api/sync-auth-config.mjs            # apply
//   node scripts/supabase-api/sync-auth-config.mjs --dry-run  # show what would change
import { api, fail, parseArgs, resolveTarget } from "./lib.mjs";

export const DEV_WEB_URL = "https://dev.app.satescolar.com";

const { flags } = parseArgs();
const dev = resolveTarget({ ...flags, target: "dev" });
const prod = resolveTarget({ ...flags, target: "prod" }, { writes: false });
if (!dev.ref) fail("No hay proyecto dev.");

const SECRET = /(smtp|sms_|hook_|secret|_key$|password_hibp_enabled$|client_id|api_key|token$|^external_.*_(client_id|secret|url|additional_client_ids|email_optional)$|saml|captcha_secret)/i;
const COPY = /^(disable_signup|external_email_enabled|external_phone_enabled|external_anonymous_users_enabled|mailer_autoconfirm|mailer_secure_email_change_enabled|mailer_otp_exp|mailer_otp_length|password_min_length|password_required_characters|jwt_exp|refresh_token_rotation_enabled|security_refresh_token_reuse_interval|security_update_password_require_reauthentication|security_manual_linking_enabled|sessions_.*|mfa_.*|rate_limit_.*|external_[a-z]+_enabled|mailer_subjects_.*|mailer_templates_.*)$/;

const p = await api(prod.token, "GET", `/v1/projects/${prod.ref}/config/auth`);
const d = await api(dev.token, "GET", `/v1/projects/${dev.ref}/config/auth`);
const patch = {};
for (const [k, v] of Object.entries(p)) {
  if (!COPY.test(k) || SECRET.test(k) || v === null) continue;
  if (k === "rate_limit_email_sent") continue; // needs custom SMTP; dev uses Supabase's built-in mailer
  if (JSON.stringify(d[k]) !== JSON.stringify(v)) patch[k] = v;
}
patch.site_url = DEV_WEB_URL;
patch.uri_allow_list = [`${DEV_WEB_URL}/**`, "https://dev.satescolar.pages.dev/**", "https://*.satescolar.pages.dev/**", "http://localhost:8080/**", "http://localhost:5173/**"].join(",");
for (const [k, v] of Object.entries(patch))
  console.log(`  ${k}: ${k.startsWith("mailer_templates") ? "(plantilla)" : JSON.stringify(d[k])} → ${k.startsWith("mailer_templates") ? "(plantilla de prod)" : JSON.stringify(v)}`);
if (flags["dry-run"]) process.exit(0);
await api(dev.token, "PATCH", `/v1/projects/${dev.ref}/config/auth`, patch);
console.log(`Auth de dev actualizado (${Object.keys(patch).length} ajustes).`);

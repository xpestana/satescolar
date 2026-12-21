// Uso: node explore.mjs <ruta> <salida.png> [script-de-pasos.mjs]
// Abre la ruta en dev como el colegio demo y guarda una captura (para planear la grabación).
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { anonymizeContext } from "./anonymize.mjs";
import { devSession, VIEW, APP_URL } from "./recorder.mjs";

const [path, out, steps] = process.argv.slice(2);
const { ref, session } = await devSession(process.env.EMAIL ?? "school@email.com");
const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({ viewport: { width: Number(process.env.W || 1280), height: Number(process.env.H || 720) }, deviceScaleFactor: 1, locale: "es-VE" });
await context.addInitScript(
  ([k, v]) => localStorage.setItem(k, v),
  [`sb-${ref}-auth-token`, JSON.stringify(session)],
);
await context.addInitScript((entries) => { for (const [k, v] of entries) localStorage.setItem(k, v); }, Object.entries(JSON.parse(process.env.STORAGE || "{}")));
await anonymizeContext(context, ref);
const page = await context.newPage();
try {
  await page.goto(`${APP_URL}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  if (steps) await (await import(pathToFileURL(resolve(steps)).href)).default(page);
  await page.screenshot({ path: out });
  console.log("ok", page.url());
} finally {
  await browser.close();
}

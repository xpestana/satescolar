// Grabador de videos cortos de tutorial (dev). Abre la app de dev con la sesión de un usuario de
// prueba, dibuja un cursor y un resaltado dentro de la página y captura cuadros con el screencast
// de Chrome. Los subtítulos, la mascota y el zoom se agregan después en assemble.mjs.
import { chromium } from "playwright-core";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { anonymizeContext } from "./anonymize.mjs";

import { api, resolveTarget } from "../supabase-api/lib.mjs";

export const VIEW = { width: 1536, height: 864 };
export const DSF = 1.75; // cuadros de 2688x1512: permiten zoom sin perder nitidez
export const APP_URL = process.env.APP_URL || "https://dev.app.satescolar.com";

/** Sesión de un usuario de prueba de dev, en memoria (nunca se imprime ni se guarda). */
export async function devSession(email) {
  const t = resolveTarget({ target: "dev" }, { writes: false });
  const keys = await api(t.token, "GET", `/v1/projects/${t.ref}/api-keys?reveal=true`);
  const service = keys.find((k) => k.name === "service_role")?.api_key;
  const anon = keys.find((k) => k.name === "anon")?.api_key;
  if (!service || !anon) throw new Error("No encontré las claves del proyecto dev");
  const base = `https://${t.ref}.supabase.co/auth/v1`;
  const gl = await fetch(`${base}/admin/generate_link`, {
    method: "POST",
    headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "magiclink", email }),
  }).then((r) => r.json());
  const tokenHash = gl.hashed_token ?? gl.properties?.hashed_token;
  if (!tokenHash) throw new Error("generate_link no devolvió token");
  const session = await fetch(`${base}/verify`, {
    method: "POST",
    headers: { apikey: anon, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "magiclink", token_hash: tokenHash }),
  }).then((r) => r.json());
  if (!session.access_token) throw new Error("verify no devolvió sesión");
  return { ref: t.ref, session };
}

// Cursor, clic y resaltado dibujados dentro de la página (salen en los cuadros y siguen al zoom).
const OVERLAY = () => {
  const install = () => {
    if (document.getElementById("__tut")) return;
    const root = document.createElement("div");
    root.id = "__tut";
    root.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";
    root.innerHTML = `
      <div id="__tut_ring" style="position:fixed;border-radius:12px;opacity:0;transition:all .35s cubic-bezier(.4,0,.2,1);
        box-shadow:0 0 0 3px hsl(207 90% 45%),0 0 0 9px hsla(207,90%,54%,.22),0 8px 28px hsla(207,90%,30%,.25)"></div>
      <div id="__tut_ripple" style="position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;
        background:hsla(207,90%,54%,.35);transform:scale(.2);opacity:0"></div>
      <svg id="__tut_cursor" width="30" height="30" viewBox="0 0 24 24" style="position:fixed;left:0;top:0;
        transform:translate(768px,500px);transition:transform .7s cubic-bezier(.45,0,.2,1);filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))">
        <path d="M4 2l15 9.2-6.6 1.4 3.9 7.3-3 1.6-3.9-7.4L4 18.6z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>`;
    document.documentElement.appendChild(root);
  };
  // Oculta la ventana de tutoriales de la propia app para que no tape la grabación.
  const style = document.createElement("style");
  style.textContent = `[data-tutorial-dialog]{display:none!important}body:has([data-tutorial-dialog]) div.fixed.inset-0[data-state="open"]:not([role]){display:none!important}`;
  window.__tut = {
    move(x, y, ms) {
      install();
      const c = document.getElementById("__tut_cursor");
      c.style.transitionDuration = `${ms}ms`;
      c.style.transform = `translate(${x - 4}px,${y - 2}px)`;
    },
    ripple(x, y) {
      install();
      const r = document.getElementById("__tut_ripple");
      r.style.left = `${x}px`;
      r.style.top = `${y}px`;
      r.animate(
        [{ transform: "scale(.2)", opacity: 0.9 }, { transform: "scale(1.6)", opacity: 0 }],
        { duration: 550, easing: "ease-out" },
      );
    },
    ring(rect, pad = 6) {
      install();
      const g = document.getElementById("__tut_ring");
      if (!rect) { g.style.opacity = "0"; return; }
      g.style.left = `${rect.x - pad}px`;
      g.style.top = `${rect.y - pad}px`;
      g.style.width = `${rect.width + pad * 2}px`;
      g.style.height = `${rect.height + pad * 2}px`;
      g.style.opacity = "1";
    },
  };
  // En dev no está la clave del servicio de tasas: su aviso de error no debe salir en los videos.
  const mute = new MutationObserver(() => {
    document.querySelectorAll('li[role="status"], [data-sonner-toast]').forEach((el) => {
      if (/BCV|FIRECRAWL/i.test(el.textContent || "")) el.style.display = "none";
    });
  });
  document.addEventListener("DOMContentLoaded", () => {
    install();
    document.head.appendChild(style);
    mute.observe(document.body, { childList: true, subtree: true });
  });
};

/** Cierra el tutorial que se abre solo en la pantalla (si no, el modal bloquea los clics). */
export async function closeTutorial(page) {
  const tut = page.locator("[data-tutorial-dialog]");
  if (!(await tut.waitFor({ state: "attached", timeout: 6000 }).then(() => true, () => false))) return;
  await tut.evaluate((el) => {
    const btns = [...el.querySelectorAll("button")];
    (btns.find((b) => /close|cerrar/i.test(b.textContent + (b.getAttribute("aria-label") || ""))) || btns.at(-1)).click();
  });
  await tut.waitFor({ state: "detached", timeout: 5000 });
}

export async function startRecorder({ email, path, outDir, setup, prepare, storage = {} }) {
  const { ref, session } = await devSession(email);
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DSF, locale: "es-VE" });
  await context.addInitScript(
    ([key, value]) => { try { localStorage.setItem(key, value); } catch { /* ignore */ } },
    [`sb-${ref}-auth-token`, JSON.stringify(session)],
  );
  // Estado guardado de la pantalla (guías ocultas, widgets recogidos) que pide cada guion.
  await context.addInitScript((entries) => {
    try { for (const [k, v] of entries) localStorage.setItem(k, v); } catch { /* ignore */ }
  }, Object.entries(storage));
  // En dev falta la llave del BCV: su aviso de error no debe salir en los videos.
  await context.addInitScript(() => {
    new MutationObserver(() => {
      for (const el of document.querySelectorAll("li[role='status'], [data-radix-toast-viewport] li, ol li"))
        if (/Error BCV/.test(el.textContent || "")) el.style.display = "none";
    }).observe(document, { childList: true, subtree: true });
  });
  await context.addInitScript(OVERLAY);
  const anon = await anonymizeContext(context, ref);
  // Rutas propias del guion (p. ej. datos de ejemplo): se registran después y tienen prioridad.
  if (prepare) await prepare(context, { ref });
  const page = await context.newPage();
  await page.goto(`${APP_URL}${path}`, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await closeTutorial(page);
  if (setup) await setup(page);

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, "frames"), { recursive: true });
  const cdp = await context.newCDPSession(page);
  const frames = [];
  let n = 0;
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    const file = `f${String(n++).padStart(5, "0")}.jpg`;
    writeFileSync(join(outDir, "frames", file), Buffer.from(data, "base64"));
    frames.push({ file, t: metadata.timestamp });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });

  const timeline = { captions: [], camera: [], cursor: [] };
  const now = () => Date.now() / 1000;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let start = 0;
  let cursor = { x: 768, y: 500 };

  const box = async (target) => {
    const loc = typeof target === "string" ? page.locator(target).first() : target;
    await loc.waitFor({ state: "visible", timeout: 15000 });
    let rect = await loc.boundingBox();
    if (!rect || rect.y < 70 || rect.y + rect.height > VIEW.height - 150) {
      // Desplazamiento suave (se ve en el video) dejando el elemento en el centro.
      await loc.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
      await sleep(900);
      rect = await loc.boundingBox();
    }
    return { loc, rect };
  };

  const rec = {
    page,
    anon,
    sleep,
    async begin() {
      await page.evaluate(() => window.__tut.move(768, 500, 0));
      await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: VIEW.width * DSF, maxHeight: VIEW.height * DSF, everyNthFrame: 1 });
      start = now();
      timeline.start = start;
      await sleep(300);
    },
    caption(text) { timeline.captions.push({ t: now(), text }); },
    /** Zoom sobre un rectángulo (px CSS) o null para volver a la vista completa. */
    camera(rect, zoom = 1.6) { timeline.camera.push({ t: now(), rect, zoom: rect ? zoom : 1 }); },
    async focus(target, zoom = 1.6, pad = 120) {
      const { rect } = await box(target);
      rec.camera({ x: rect.x - pad, y: rect.y - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }, zoom);
      await sleep(750);
    },
    async point(target, { ring = true, ms = 750 } = {}) {
      const { loc, rect } = await box(target);
      const x = rect.x + rect.width / 2;
      const y = rect.y + rect.height / 2;
      const dist = Math.hypot(x - cursor.x, y - cursor.y);
      const dur = Math.max(350, Math.min(ms, dist * 1.4));
      await page.evaluate(([x, y, d]) => window.__tut.move(x, y, d), [x, y, dur]);
      cursor = { x, y };
      timeline.cursor.push({ t: now() + dur / 1000, x, y });
      if (ring) await page.evaluate((r) => window.__tut.ring(r), rect);
      await sleep(dur + 120);
      return loc;
    },
    async ring(target) {
      if (!target) return page.evaluate(() => window.__tut.ring(null));
      const { rect } = await box(target);
      await page.evaluate((r) => window.__tut.ring(r), rect);
    },
    async click(target, opts = {}) {
      const loc = await rec.point(target, opts);
      await page.evaluate(([x, y]) => window.__tut.ripple(x, y), [cursor.x, cursor.y]);
      await sleep(180);
      await loc.click();
      await page.evaluate(() => window.__tut.ring(null));
      await sleep(opts.after ?? 600);
      return loc;
    },
    async fill(target, text, opts = {}) {
      const loc = await rec.click(target, { ...opts, after: 200 });
      await loc.fill(text);
      await sleep(opts.after ?? 800);
    },
    async type(target, text, opts = {}) {
      const loc = await rec.click(target, { ...opts, after: 200 });
      await loc.pressSequentially(text, { delay: 85 });
      await sleep(opts.after ?? 700);
    },
    async end(hold = 900) {
      await page.evaluate(() => window.__tut.ring(null));
      await sleep(hold);
      timeline.end = now();
      await cdp.send("Page.stopScreencast");
      await sleep(200);
      writeFileSync(join(outDir, "frames.json"), JSON.stringify(frames));
      writeFileSync(join(outDir, "timeline.json"), JSON.stringify(timeline, null, 1));
      await browser.close();
    },
    async abort() { await browser.close(); },
  };
  return rec;
}

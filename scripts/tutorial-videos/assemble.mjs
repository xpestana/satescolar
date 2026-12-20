// Arma el MP4 final de una grabación: tarjeta de título, zoom ("cámara"), subtítulo con la
// mascota y codificación H.264. Uso interno desde make.mjs.
import { chromium } from "playwright-core";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = require("sharp");
const ffmpeg = require("ffmpeg-static");

const OUT_W = 1920;
const OUT_H = 1080;
const FPS = 30;
const TITLE_SECONDS = 2.2;
const MASCOT_DIR = fileURLToPath(new URL("../../src/assets/mascot/", import.meta.url));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const dataUrl = (file) => `data:image/webp;base64,${readFileSync(join(MASCOT_DIR, file)).toString("base64")}`;

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Quicksand:wght@500;600;700&display=swap');
*{box-sizing:border-box;margin:0}
html,body{width:${OUT_W}px;height:${OUT_H}px;background:transparent;font-family:Quicksand,sans-serif}
.cap{position:absolute;left:215px;right:160px;bottom:40px;display:flex;justify-content:flex-start}
.cap.top{bottom:auto;top:36px;left:0;right:0;justify-content:center}
.card{display:flex;align-items:center;gap:22px;background:#fff;border-radius:26px;padding:24px 34px 24px 26px;
  box-shadow:0 18px 50px rgba(8,40,80,.28),0 0 0 1px rgba(8,60,120,.08);max-width:1380px}
.num{flex:none;width:58px;height:58px;border-radius:50%;background:hsl(207 90% 35%);color:#fff;font-weight:700;
  font-size:30px;display:flex;align-items:center;justify-content:center}
.txt{font-size:38px;font-weight:600;color:#0f2238;line-height:1.25}
.mascot{position:absolute;left:10px;bottom:0;height:265px;width:195px;overflow:hidden}
.mascot img{width:195px;position:absolute;top:0;left:0}
.title{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.tcard{display:flex;align-items:center;gap:44px;background:#fff;border-radius:40px;padding:48px 70px 48px 40px;
  box-shadow:0 30px 80px rgba(0,20,50,.35);max-width:1500px}
.tcard img{height:440px}
.chip{display:inline-block;background:hsl(207 90% 35% / .1);color:hsl(207 90% 32%);font-weight:700;font-size:28px;
  padding:8px 22px;border-radius:999px;margin-bottom:22px}
.ttl{font-size:70px;font-weight:700;color:#0f2238;line-height:1.12}
.sub{font-size:34px;font-weight:500;color:#475569;margin-top:18px;line-height:1.3}
`;

async function renderOverlays(spec, captions) {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({ viewport: { width: OUT_W, height: OUT_H } });
  const shot = async (body) => {
    await page.setContent(`<html><head><style>${CSS}</style></head><body>${body}</body></html>`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    return page.screenshot({ omitBackground: true });
  };
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const title = await shot(`<div class="title"><div class="tcard"><img src="${dataUrl("wave.webp")}"/>
    <div><div class="chip">${esc(spec.screen)}</div><div class="ttl">${esc(spec.title)}</div>
    ${spec.subtitle ? `<div class="sub">${esc(spec.subtitle)}</div>` : ""}</div></div></div>`);
  const caps = [];
  for (const [i, c] of captions.entries()) {
    const card = `<div class="card"><div class="num">${i + 1}</div><div class="txt">${esc(c.text)}</div></div>`;
    caps.push({
      bottom: await shot(`<div class="mascot"><img src="${dataUrl("point.webp")}"/></div><div class="cap">${card}</div>`),
      top: await shot(`<div class="cap top">${card}</div>`),
    });
  }
  await browser.close();
  return { title, caps };
}

/** Estado de la cámara (rectángulo de recorte en px del cuadro fuente) en el instante t. */
function cameraAt(keys, t, srcW, srcH, scale) {
  const full = { x: 0, y: 0, w: srcW, h: srcH };
  const toRect = (k) => {
    if (!k.rect || k.zoom <= 1) return full;
    const w = srcW / k.zoom;
    const h = srcH / k.zoom;
    const cx = (k.rect.x + k.rect.width / 2) * scale;
    const cy = (k.rect.y + k.rect.height / 2) * scale + h * 0.1;
    return { x: Math.min(Math.max(cx - w / 2, 0), srcW - w), y: Math.min(Math.max(cy - h / 2, 0), srcH - h), w, h };
  };
  const mix = (seg, at) => {
    const e = ease(Math.min(1, Math.max(0, (at - seg.t0) / 0.7)));
    const l = (p) => seg.from[p] + (seg.to[p] - seg.from[p]) * e;
    return { x: l("x"), y: l("y"), w: l("w"), h: l("h") };
  };
  let seg = { from: full, to: full, t0: -Infinity };
  for (const k of keys) {
    if (k.t > t) break;
    seg = { from: mix(seg, k.t), to: toRect(k), t0: k.t };
  }
  return mix(seg, t);
}

export async function assemble(dir, spec, outFile) {
  const frames = JSON.parse(readFileSync(join(dir, "frames.json"), "utf8"));
  const tl = JSON.parse(readFileSync(join(dir, "timeline.json"), "utf8"));
  if (!frames.length) throw new Error("sin cuadros");
  const meta = await sharp(join(dir, "frames", frames[0].file)).metadata();
  const srcW = meta.width;
  const srcH = meta.height;
  const scale = srcW / 1536;
  const { title, caps } = await renderOverlays(spec, tl.captions);

  const outDir = join(dir, "out");
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir);
  let n = 0;
  const write = (buf) => writeFileSync(join(outDir, `${String(n++).padStart(5, "0")}.jpg`), buf);

  // Tarjeta de título sobre el primer cuadro desenfocado.
  const bg = await sharp(join(dir, "frames", frames[0].file)).resize(OUT_W, OUT_H).blur(10).modulate({ brightness: 0.75 }).toBuffer();
  const titleFrame = await sharp(bg).composite([{ input: title }]).jpeg({ quality: 92 }).toBuffer();
  for (let i = 0; i < TITLE_SECONDS * FPS; i++) write(titleFrame);

  let fi = 0;
  for (let t = tl.start; t <= tl.end; t += 1 / FPS) {
    while (fi + 1 < frames.length && frames[fi + 1].t <= t) fi++;
    const cam = cameraAt(tl.camera, t, srcW, srcH, scale);
    let ci = -1;
    tl.captions.forEach((c, i) => { if (c.t <= t) ci = i; });
    // Si el cursor está en la franja de abajo (donde va el subtítulo), el subtítulo sube.
    let cur = null;
    for (const c of tl.cursor ?? []) if (c.t <= t) cur = c;
    const curY = cur ? ((cur.y * scale - cam.y) / cam.h) * OUT_H : 0;
    const layers = ci >= 0 ? [{ input: spec.captionTop || curY > OUT_H * 0.72 ? caps[ci].top : caps[ci].bottom }] : [];
    const img = sharp(join(dir, "frames", frames[fi].file))
      .extract({ left: Math.round(cam.x), top: Math.round(cam.y), width: Math.round(Math.min(cam.w, srcW - Math.round(cam.x))), height: Math.round(Math.min(cam.h, srcH - Math.round(cam.y))) })
      .resize(OUT_W, OUT_H, { fit: "fill", kernel: "lanczos3" });
    write(await sharp(await img.toBuffer()).composite(layers).jpeg({ quality: 92 }).toBuffer());
  }

  execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(outDir, "%05d.jpg"),
    "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart", outFile]);
  rmSync(outDir, { recursive: true, force: true });
  return { seconds: n / FPS };
}

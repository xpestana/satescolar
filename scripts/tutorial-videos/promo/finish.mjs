// Tarjeta final + música para el video promocional del chat. Uso: node promo/finish.mjs <video> <musica> <salida>
import { chromium } from "playwright-core";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const ffmpeg = require("ffmpeg-static");
const [video, music, out] = process.argv.slice(2);
const mascot = (f) => `data:image/webp;base64,${readFileSync(fileURLToPath(new URL(`../../../src/assets/mascot/${f}`, import.meta.url))).toString("base64")}`;

const html = `<html><head><style>
@import url('https://fonts.googleapis.com/css2?family=Quicksand:wght@500;600;700&display=swap');
*{box-sizing:border-box;margin:0}
body{width:1920px;height:1080px;font-family:Quicksand,sans-serif;display:flex;align-items:center;justify-content:center;
 background:radial-gradient(circle at 30% 40%,#1e6fc0 0%,#0b4f96 45%,#062a52 100%)}
.wrap{display:flex;align-items:center;gap:70px}
img{height:720px;filter:drop-shadow(0 30px 50px rgba(0,0,0,.35))}
.chip{display:inline-block;background:rgba(255,255,255,.16);color:#fff;font-weight:700;font-size:32px;padding:10px 26px;border-radius:999px}
h1{color:#fff;font-size:92px;line-height:1.05;margin:26px 0 18px;font-weight:700}
p{color:#d7e8fb;font-size:40px;line-height:1.35;font-weight:500;max-width:920px}
.wa{margin-top:44px;display:inline-flex;align-items:center;gap:18px;background:#16a34a;color:#fff;font-size:42px;font-weight:700;
 padding:22px 40px;border-radius:999px;box-shadow:0 16px 40px rgba(0,0,0,.3)}
.url{margin-top:26px;color:#fff;font-size:34px;font-weight:600;opacity:.9}
</style></head><body><div class="wrap"><img src="${mascot("wave.webp")}"/>
<div><span class="chip">Nuevo en SAT Escolar</span>
<h1>Tu asistente<br/>de ayuda con IA</h1>
<p>Pregúntale dónde está cada cosa y te lleva a la pantalla, con su video. Incluido para tu colegio.</p>
<div class="wa">WhatsApp +58 412-0743558</div>
<div class="url">satescolar.com</div></div></div></body></html>`;

const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.setContent(html, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
const card = out.replace(/\.mp4$/, "-final.png");
writeFileSync(card, await page.screenshot());
await browser.close();

// El video se acelera un poco para que, con la tarjeta final, dure lo mismo que la música.
const probe = (file) => {
  try { execFileSync(ffmpeg, ["-i", file], { stdio: "pipe" }); } catch (e) {
    const m = String(e.stderr).match(/Duration: (\d+):(\d+):([\d.]+)/);
    return +m[1] * 3600 + +m[2] * 60 + +m[3];
  }
};
const CARD = 5;
const vDur = probe(video);
const mDur = probe(music);
const speed = Math.max(1, vDur / (mDur - CARD));
const total = vDur / speed + CARD;
execFileSync(ffmpeg, ["-y", "-loglevel", "error",
  "-i", video, "-loop", "1", "-t", String(CARD), "-i", card, "-i", music,
  "-filter_complex",
  `[0:v]setpts=PTS/${speed.toFixed(4)},fps=30,format=yuv420p[v0];` +
  `[1:v]scale=1920:1080,fps=30,format=yuv420p,fade=t=in:st=0:d=0.6[v1];` +
  `[v0][v1]concat=n=2:v=1:a=0[v];` +
  `[2:a]atrim=0:${total.toFixed(2)},volume=0.7,afade=t=in:d=1,afade=t=out:st=${(total - 3).toFixed(2)}:d=3[a]`,
  "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-c:a", "aac", "-b:a", "192k",
  "-movflags", "+faststart", out]);
console.log(`listo: ${out} (${total.toFixed(1)} s, video x${speed.toFixed(2)})`);

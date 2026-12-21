// Uso: node make.mjs videos/<pantalla>.mjs [<id> ...]   (todos si no se indica). Ver README.md.
import { pathToFileURL } from "node:url";
import { join, resolve } from "node:path";
import { mkdirSync } from "node:fs";
import { startRecorder } from "./recorder.mjs";
import { assemble } from "./assemble.mjs";

const [file, ...ids] = process.argv.slice(2);
const mod = await import(pathToFileURL(resolve(file)).href);
const { VIDEOS, SCREEN, PATH } = mod;
const suffix = mod.MODE === "student" ? "-est" : "";
const OUT = process.env.OUT_DIR ?? "out";
mkdirSync(OUT, { recursive: true });
for (const id of ids.length ? ids : Object.keys(VIDEOS)) {
  const v = VIDEOS[id];
  const dir = join("work", id + suffix);
  const rec = await startRecorder({ email: mod.EMAIL ?? "school@email.com", path: v.path ?? PATH, outDir: dir, setup: v.setup, prepare: v.prepare ?? mod.prepare, storage: { ...mod.STORAGE, ...v.storage } });
  try {
    await rec.begin();
    await v.run(rec);
    await rec.end();
  } catch (e) {
    await rec.page.screenshot({ path: join(OUT, `${id}${suffix}-error.png`) }).catch(() => {});
    await rec.abort();
    console.error(id, "falló:", e.message.split("\n").slice(0, 3).join(" | "));
    continue;
  }
  const { seconds } = await assemble(dir, { screen: v.screen ?? SCREEN, title: v.title, subtitle: v.subtitle, captionTop: v.captionTop }, join(OUT, `${id}${suffix}.mp4`));
  console.log(id, "listo:", seconds.toFixed(1), "s");
}

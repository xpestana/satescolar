// Packs the help chat's static knowledge into the Edge Function (docs/ayuda/README.md):
//  - the general guides in docs/ayuda/<role>/*.md
//  - the sidebar menu (section, label, route, permission, module) read from AppSidebar.tsx
// Screen guides come from the `tutorials` table at run time, not from here.
//
//   node scripts/help-guides/build.mjs          # writes supabase/functions/help-assistant/guides.generated.ts
//   node scripts/help-guides/build.mjs --check  # fails if the generated file is out of date
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ROLES = ["school", "teacher", "representative"];
const OUT = join(ROOT, "supabase", "functions", "help-assistant", "guides.generated.ts");
const MODULE_GROUPS = { TEACHING_MODULES: ["grades", "virtual_classroom", "attendance"] };

/** Splits a guide file into blocks: ---, header lines, ---, body, repeated. */
export function parseGuideFile(text, fileId) {
  const parts = text.replace(/\r\n/g, "\n").split(/^---\s*$/m);
  const guides = [];
  for (let i = 1; i + 1 < parts.length; i += 2) {
    const header = Object.fromEntries(
      parts[i]
        .split("\n")
        .map((l) => l.replace(/\s+#.*$/, "").match(/^([a-z_]+):\s*(.*)$/))
        .filter(Boolean)
        .map((m) => [m[1], m[2].trim()]),
    );
    const body = parts[i + 1].trim().replace(/\s*\n\s*/g, " ");
    if (!header.titulo || !body) throw new Error(`${fileId}: bloque ${(i + 1) / 2} sin titulo o sin texto`);
    if (header.ruta && !header.ruta.startsWith("/")) throw new Error(`${fileId}: ruta inválida ${header.ruta}`);
    guides.push({
      id: `${fileId}#${(i + 1) / 2}`,
      title: header.titulo,
      keywords: header.claves ?? "",
      route: header.ruta || null,
      body,
    });
  }
  return guides;
}

/** Reads the sidebar sections of one role from AppSidebar.tsx. */
export function parseSidebarMenu(source, role) {
  const menu = [];
  const sectionRe = /\{\s*(?:title:\s*"([^"]+)",\s*)?requiredRole:\s*"([a-z]+)",\s*items:\s*\[([\s\S]*?)\],\s*\}/g;
  for (const s of source.matchAll(sectionRe)) {
    if (s[2] !== role) continue;
    for (const it of s[3].matchAll(/\{\s*label:\s*"([^"]+)",\s*href:\s*"([^"]+)"([^}]*)\}/g)) {
      const rest = it[3];
      const permission = rest.match(/permission:\s*"([^"]+)"/)?.[1] ?? null;
      const modRaw = rest.match(/module:\s*("([a-z_]+)"|[A-Z_]+)/);
      const modules = !modRaw ? [] : modRaw[2] ? [modRaw[2]] : MODULE_GROUPS[modRaw[1]];
      if (modRaw && !modules) throw new Error(`Grupo de módulos desconocido: ${modRaw[1]}`);
      menu.push({ section: s[1] ?? "", label: it[1], route: it[2], permission, modules });
    }
  }
  return menu;
}

function build() {
  const sidebar = readFileSync(join(ROOT, "src", "components", "layout", "AppSidebar.tsx"), "utf8");
  const data = {};
  for (const role of ROLES) {
    const dir = join(ROOT, "docs", "ayuda", role);
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".md")).sort() : [];
    const guides = files.flatMap((f) => parseGuideFile(readFileSync(join(dir, f), "utf8"), `${role}/${f.replace(/\.md$/, "")}`));
    const menu = parseSidebarMenu(sidebar, role);
    if (!menu.length) throw new Error(`No encontré el menú de ${role} en AppSidebar.tsx`);
    data[role] = { guides, menu };
  }
  const text = [
    "// GENERADO por scripts/help-guides/build.mjs desde docs/ayuda y AppSidebar.tsx. No editar a mano.",
    'import type { RoleKnowledge } from "./types.ts";',
    "",
    `export const STATIC_KNOWLEDGE: Record<string, RoleKnowledge> = ${JSON.stringify(data, null, 2)};`,
    "",
  ].join("\n");
  return { text, data };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { text: out, data } = build();
  if (process.argv.includes("--check")) {
    const cur = existsSync(OUT) ? readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") : "";
    if (cur !== out) {
      console.error("✖ guides.generated.ts está desactualizado: corre node scripts/help-guides/build.mjs");
      process.exit(1);
    }
    console.log("✓ guías al día");
  } else {
    writeFileSync(OUT, out);
    for (const [r, k] of Object.entries(data)) console.log(`  ${r}: ${k.guides.length} guías generales, ${k.menu.length} opciones de menú`);
  }
}

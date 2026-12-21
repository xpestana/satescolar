// Comunes de los videos del docente: se graba con el docente de prueba de dev.
export const EMAIL = "docenteprueba1@email.com";
// Sus asignaciones en dev: Matemáticas 3er Año (bachillerato) y 1er Grado (primaria).
export const MAT = "ae221c82-aab8-41a9-9278-222900c57f08";
export const PRI = "7ee0be72-8ba8-4ff3-ab4d-d87ddef9eeea";

/**
 * Simula el guardado en estas tablas: la petición se responde aquí con "guardado" y nunca llega
 * a la base de datos. Sirve para mostrar cómo se carga una nota o una asistencia sin cambiar nada.
 * Las demás escrituras siguen bloqueadas por el anonimizador.
 */
export const fakeWrites = (tables) => async (context) => {
  const re = new RegExp(`/rest/v1/(${tables.join("|")})$`);
  // Lo "guardado" se recuerda y se refleja cuando la pantalla vuelve a leer la tabla.
  const written = {};
  const KEYS = ["student_id", "evaluation_plan_item_id", "momento", "entity_id", "attendance_date", "subject_id", "section_id"];
  context.__patchResponse = (table, data) => {
    const rows = written[table];
    if (!rows?.length || !Array.isArray(data)) return data;
    return data.map((row) => {
      const w = rows.findLast((x) => KEYS.every((k) => !(k in x) || !(k in row) || String(x[k]) === String(row[k]))
        && KEYS.some((k) => k in x && k in row));
      if (!w) return row;
      const merged = { ...row };
      for (const [k, v] of Object.entries(w)) if (k in row && !k.endsWith("_id") && k !== "id") merged[k] = v;
      return merged;
    });
  };
  await context.route((url) => re.test(url.pathname), (route) => {
    const req = route.request();
    if (["GET", "HEAD", "OPTIONS"].includes(req.method())) return route.fallback();
    const table = new URL(req.url()).pathname.split("/").pop();
    try { (written[table] ??= []).push(...[].concat(JSON.parse(req.postData() || "[]"))); } catch { /* ignore */ }
    const wantsRows = /return=representation/.test(req.headers()["prefer"] ?? "");
    let body = "";
    if (wantsRows) {
      try {
        const rows = [].concat(JSON.parse(req.postData() || "[]"));
        body = JSON.stringify(rows.map((r, i) => ({ id: `00000000-0000-4000-8000-00000000000${i}`, ...r })));
      } catch { body = "[]"; }
    }
    return route.fulfill({ status: wantsRows ? 201 : 204, contentType: "application/json", body });
  });
};

/** Cierra las guías desplegables del aula virtual para que la pantalla quede despejada. */
export const hideGuides = async (page) => {
  const btn = page.getByRole("button", { name: "Ocultar", exact: true });
  await btn.first().waitFor({ timeout: 8000 }).catch(() => {});
  for (let i = 0; i < 3 && (await btn.count()); i++) { await btn.first().click().catch(() => {}); await page.waitForTimeout(500); }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
};

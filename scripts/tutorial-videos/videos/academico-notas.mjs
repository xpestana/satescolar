// Guiones de los videos de Notas y Boletas (/notas/consulta).
// OJO: las casillas de nota se guardan solas al salir de ellas. Aquí NUNCA se escribe en
// una casilla de nota ni se pulsan +/−, «Guardar Todos», «Guardar Informe» o los
// interruptores de publicación: solo se señalan.
export const SCREEN = "Notas y Boletas";
export const PATH = "/notas/consulta";

const combo = (p, i) => p.locator("main button[role=combobox]").nth(i);
const firstRow = (p) => p.locator("main tbody tr").first();
const dialog = (p) => p.getByRole("dialog").last();
const tab = (p, name) => p.getByRole("tab", { name });

const BACH = { area: /^Matematicas$/, seccion: /^3er Año - U$/ };
const PRIM = { area: /^4to Grado$/, seccion: /^4to Grado - U$/ };
const PRE = { area: /^Cultura$/, seccion: /^I Nivel - U$/ };

/** Elige área y sección en los filtros de arriba. */
async function filtros(r, { area, seccion }, { lento = false } = {}) {
  const p = r.page;
  await r.click(combo(p, 1), { after: lento ? 900 : 600 });
  await r.click(p.getByRole("option", { name: area }).first(), { after: lento ? 1200 : 900 });
  await r.click(combo(p, 2), { after: lento ? 900 : 600 });
  await r.click(p.getByRole("option", { name: seccion }).first(), { after: 2200 });
}

/** Deja elegidos área, sección y pestaña antes de grabar (no sale en el video). */
const pre = (sel, tabName) => async (page) => {
  const pick = async (i, name) => {
    await combo(page, i).click();
    await page.waitForTimeout(700);
    await page.getByRole("option", { name }).first().click();
    await page.waitForTimeout(1800);
  };
  await pick(1, sel.area);
  await pick(2, sel.seccion);
  if (tabName) {
    await tab(page, tabName).click();
    await page.waitForTimeout(2500);
  }
  await page.mouse.move(768, 500);
};

export const VIDEOS = {
  consultar: {
    title: "¿Cómo veo las notas que cargó un docente?",
    subtitle: "Filtros y consulta del plan de evaluación",
    async run(r) {
      const p = r.page;
      r.caption("Elige el área y la sección");
      await filtros(r, BACH, { lento: true });
      r.caption("Y el momento que quieres revisar");
      await r.point(p.getByRole("button", { name: /Momento\s*1/ }), { ms: 800 });
      await r.sleep(1200);
      r.caption("Aquí ves cada evaluación del plan del docente y su nota");
      await r.focus(p.locator("main table").first(), 1.25, 30);
      await r.sleep(2600);
      r.camera(null);
      r.caption("Esta pestaña es solo de consulta: el docente las carga desde su sesión");
      await r.point(tab(p, "Consulta de Notas del Docente"), { ms: 800 });
      await r.sleep(2000);
    },
  },
  "nota-bachillerato": {
    setup: pre(BACH),
    title: "¿Cómo pongo o corrijo una nota en bachillerato?",
    subtitle: "Notas finales de cada momento",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Notas Finales y Construcción de Boletas»");
      await r.click(tab(p, /Notas Finales/), { after: 2500 });
      const row = firstRow(p);
      r.caption("Cada momento trae el promedio del plan de evaluación del docente");
      await r.focus(row, 1.35, 40);
      await r.point(row.locator("input").first(), { ms: 900 });
      await r.sleep(1600);
      r.caption("Si la cambias, se guarda sola al salir de la casilla");
      await r.sleep(2000);
      r.caption("Debajo van la observación y las asistencias del momento");
      await r.point(row.locator("textarea").first(), { ms: 800 });
      await r.sleep(1600);
      r.camera(null);
      r.caption("Con «Ajustes» cambias cómo se calculan y redondean las notas");
      await r.point(p.getByRole("button", { name: "Ajustes" }), { ms: 800 });
      await r.sleep(2000);
    },
  },
  ajustar: {
    setup: pre(BACH, /Notas Finales/),
    title: "¿Cómo subo o bajo un punto a una nota?",
    subtitle: "Ajuste sin tocar el plan del docente",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      await r.focus(row, 1.6, 30);
      r.caption("Con + y − subes o bajas un punto a la nota ya guardada");
      await r.point(row.locator("button:has(svg.lucide-plus)").first(), { ms: 900 });
      await r.sleep(1200);
      await r.point(row.locator("button:has(svg.lucide-minus)").first(), { ms: 600 });
      await r.sleep(1200);
      r.caption("Aquí ves cuántos puntos lleva ajustados");
      const info = row.locator("svg.lucide-info").first();
      await r.point(info, { ms: 700, ring: false });
      await info.hover();
      await r.sleep(2400);
      r.camera(null);
    },
  },
  definitiva: {
    setup: pre(BACH, /Notas Finales/),
    title: "¿Cómo guardo la Definitiva Final?",
    subtitle: "La nota del año que va en la boleta anual",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      r.caption("La Definitiva Final es el promedio de los tres momentos");
      await r.point(p.locator("main thead").getByText("Definitiva Final"), { ms: 900 });
      await r.sleep(1600);
      r.caption("Indica si fue Asistente o Inasistente, y si aprobó");
      await r.point(row.getByText("Asistente").first(), { ms: 800 });
      await r.sleep(1000);
      await r.point(row.getByText("Aprobado").first(), { ms: 700 });
      await r.sleep(1400);
      r.caption("No se guarda sola con los momentos: hay que guardarla");
      await r.point(p.locator("main thead").getByText(/Debe guardarse/), { ms: 800 });
      await r.sleep(1800);
      r.caption("Sal de su casilla o pulsa «Guardar Todos» para guardar todas");
      await r.point(p.getByRole("button", { name: /Guardar Todos/ }), { ms: 900 });
      await r.sleep(2200);
    },
  },
  "nota-primaria": {
    setup: pre(PRIM, /Notas Finales/),
    title: "¿Cómo cargo las notas e informes de primaria?",
    subtitle: "Literal e informe descriptivo de cada momento",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      r.caption("En primaria cada momento lleva un literal de la A a la E");
      await r.focus(row, 1.35, 40);
      await r.point(row.locator("input").first(), { ms: 900 });
      await r.sleep(1600);
      r.caption("Con este botón redactas el informe descriptivo del momento");
      await r.click(row.locator("button:has(svg.lucide-file-text)").first(), { after: 3500 });
      r.camera(null);
      r.caption("Escribe el informe; a la derecha ves cómo queda en la boleta");
      await r.point(dialog(p).getByText("Informe Descriptivo").first(), { ms: 800 });
      await r.sleep(2000);
      r.caption("Abajo van el literal, las inasistencias y el proyecto");
      await r.point(dialog(p).getByText("Literal (A-E)").first(), { ms: 800 });
      await r.sleep(1800);
      r.caption("Al terminar, pulsa «Guardar Informe»");
      await r.point(dialog(p).getByRole("button", { name: "Guardar Informe" }), { ms: 800 });
      await r.sleep(1800);
    },
  },
  "nota-preescolar": {
    setup: pre(PRE, /Notas Finales/),
    title: "¿Cómo cargo los informes de preescolar?",
    subtitle: "Un informe por momento",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      r.caption("En preescolar cada momento se evalúa con un informe");
      await r.focus(row, 1.35, 40);
      await r.point(row.locator("button:has(svg.lucide-file-text)").first(), { ms: 900 });
      await r.sleep(1200);
      r.caption("Ábrelo y redacta cómo le fue al estudiante");
      await r.click(row.locator("button:has(svg.lucide-file-text)").first(), { after: 3500 });
      r.camera(null);
      await r.point(dialog(p).locator(".ProseMirror, [contenteditable=true]").first(), { ms: 800, ring: false });
      await r.sleep(1800);
      r.caption("Y pulsa «Guardar Informe»");
      await r.point(dialog(p).getByRole("button", { name: /Guardar/ }).last(), { ms: 800 });
      await r.sleep(1800);
    },
  },
  boletas: {
    setup: pre(BACH),
    title: "¿Cómo descargo las boletas?",
    subtitle: "Por momento o la definitiva del año",
    async run(r) {
      const p = r.page;
      r.caption("El momento elegido arriba define qué periodos salen en la boleta");
      await r.point(p.getByRole("button", { name: /Momento\s*2/ }), { ms: 800 });
      await r.sleep(1800);
      r.caption("Abre «Descarga de Boletas»");
      await r.click(tab(p, "Descarga de Boletas"), { after: 2200 });
      r.caption("«Descargar Boleta» te la muestra para revisarla");
      await r.click(p.getByRole("button", { name: "Descargar Boleta" }).first(), { after: 6000 });
      r.caption("Si está bien, descárgala en PDF");
      await r.point(dialog(p).getByRole("button", { name: "Descargar PDF" }), { ms: 800 });
      await r.sleep(1600);
      await p.keyboard.press("Escape");
      await r.sleep(800);
      r.caption("«Descargar Definitiva Final» es el boletín completo del año");
      await r.point(p.getByRole("button", { name: "Descargar Definitiva Final" }).first(), { ms: 800 });
      await r.sleep(1800);
      r.caption("O descarga las de toda la sección de una vez");
      await r.point(p.getByRole("button", { name: "Descargar todas las boletas" }), { ms: 800 });
      await r.sleep(1800);
    },
  },
  diagnostico: {
    setup: pre(PRIM),
    title: "¿Cómo redacto el diagnóstico?",
    subtitle: "Preescolar y primaria",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Diagnóstico»");
      await r.click(tab(p, "Diagnóstico"), { after: 2500 });
      r.caption("Aquí ves cuántos llevas redactados");
      await r.point(p.getByText(/redactados/).first(), { ms: 800 });
      await r.sleep(1400);
      r.caption("Pulsa «Redactar» en un estudiante");
      await r.click(p.getByRole("button", { name: "Redactar" }).first(), { after: 2600 });
      r.caption("Llena fortalezas, debilidades y aspectos a superar");
      await r.point(dialog(p).getByText("FORTALEZAS"), { ms: 800 });
      await r.sleep(900);
      await r.point(dialog(p).getByText("DEBILIDADES"), { ms: 600 });
      await r.sleep(900);
      await r.point(dialog(p).getByText("ASPECTOS A SUPERAR"), { ms: 600 });
      await r.sleep(1200);
      r.caption("«Guardar», o «Siguiente» para seguir con el próximo estudiante");
      await r.point(dialog(p).getByRole("button", { name: "Guardar", exact: true }), { ms: 800 });
      await r.sleep(900);
      await r.point(dialog(p).getByRole("button", { name: /Siguiente/ }).last(), { ms: 600 });
      await r.sleep(1400);
      await p.keyboard.press("Escape");
      await r.sleep(700);
      r.caption("Con «PDF» lo descargas");
      await r.point(p.getByRole("button", { name: "PDF" }).first(), { ms: 800 });
      await r.sleep(1600);
    },
  },
  visibilidad: {
    title: "¿Cómo publico las notas a los representantes?",
    subtitle: "Qué momentos ven y a quién bloquear",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Visibilidad para Representantes»");
      await r.click(tab(p, "Visibilidad para Representantes"), { after: 2500 });
      r.caption("Enciende un momento cuando quieras que lo vean; aplica a todo el colegio");
      await r.focus(p.getByText("Publicación de notas y boletas").first(), 1.3, 200);
      await r.point(p.getByRole("switch").nth(1), { ms: 900 });
      await r.sleep(2200);
      r.camera(null);
      r.caption("Quien tenga cuotas vencidas queda bloqueado automáticamente");
      await r.sleep(2000);
      r.caption("Y aquí bloqueas a un estudiante en particular");
      await r.point(p.getByText("Bloqueo de notas y boletas por estudiante"), { ms: 800 });
      await r.sleep(900);
      await r.point(p.getByText("Notas permitidas").first(), { ms: 700 });
      await r.sleep(1800);
    },
  },
};

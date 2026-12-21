// Guiones de Registro de Notas del docente (/teacher/materias/:assignmentId/notas).
// El guardado de notas y boletas se simula (fakeWrites): nada llega a la base de datos.
import { EMAIL, MAT, PRI, fakeWrites } from "./docente-common.mjs";
export { EMAIL };
export const SCREEN = "Registro de Notas";
export const PATH = `/teacher/materias/${MAT}/notas`;
export const prepare = fakeWrites(["student_grades", "primary_final_reports", "preschool_final_reports"]);

const PRIM = `/teacher/materias/${PRI}/notas`;
const row = (p, i) => p.locator("main table").first().locator("tbody tr").nth(i);
const boleta = (p) => p.locator("main table").last();

export const VIDEOS = {
  bachillerato: {
    title: "¿Cómo cargo las notas?",
    subtitle: "Bachillerato: nota del 1 al 20",
    async run(r) {
      const p = r.page;
      r.caption("Cada columna es una evaluación de tu plan; cada fila, un estudiante");
      await r.point(p.locator("main thead th").nth(2), { ms: 900 });
      await r.sleep(1400);
      r.caption("Haz clic en la casilla y escribe la nota");
      const cell = row(p, 1).locator("input").first();
      await r.click(cell, { after: 300 });
      await cell.fill("");
      await r.type(cell, "15", { after: 500 });
      r.caption("Al pasar a la siguiente casilla, la nota se guarda sola");
      await cell.press("Tab");
      await r.sleep(800);
      await r.focus(row(p, 1), 1.25, 40);
      await r.sleep(2200);
      r.camera(null);
      r.caption("Con la tecla Tab avanzas rápido de una casilla a otra");
      await r.sleep(1800);
    },
  },
  primaria: {
    title: "¿Cómo cargo las notas en primaria?",
    subtitle: "Notas descriptivas",
    path: PRIM,
    async run(r) {
      const p = r.page;
      r.caption("En primaria escribes cómo le fue al estudiante en cada actividad");
      const box = row(p, 0).locator("textarea").first();
      await r.click(box, { after: 300 });
      await r.type(box, "Lee oraciones cortas con fluidez.", { after: 500 });
      r.caption("Al salir de la casilla se guarda sola");
      await box.press("Tab");
      await r.sleep(800);
      await r.focus(row(p, 0), 1.2, 40);
      await r.sleep(2200);
      r.camera(null);
      await r.sleep(500);
    },
  },
  boleta: {
    title: "¿Cómo lleno la boleta de primaria?",
    subtitle: "Informe, literal y asistencias",
    path: PRIM,
    setup: async (page) => { await page.getByText(/^Boleta —/).scrollIntoViewIfNeeded(); await page.waitForTimeout(600); },
    async run(r) {
      const p = r.page;
      r.caption("Más abajo está la boleta del momento");
      await r.focus(p.getByText(/^Boleta —/), 1.3, 120);
      await r.sleep(1600);
      r.camera(null);
      r.caption("Con este botón redactas el informe de cada estudiante");
      await r.click(boleta(p).locator("tbody tr").first().locator("button").first(), { after: 1600 });
      await r.sleep(1600);
      await p.keyboard.press("Escape");
      await r.sleep(600);
      r.caption("Al lado eliges el literal y anotas asistencias e inasistencias");
      await r.point(boleta(p).locator("tbody tr").first().locator("button").nth(1), { ms: 800 });
      await r.point(boleta(p).locator("tbody tr").first().locator("input").first(), { ms: 800 });
      await r.sleep(1200);
      r.caption("Arriba, tu firma: decide si se imprime en la boleta");
      await r.point(p.getByText("Firma del docente en la boleta"), { ms: 900 });
      await r.sleep(2000);
    },
  },
};

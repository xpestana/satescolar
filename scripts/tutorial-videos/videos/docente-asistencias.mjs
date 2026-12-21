// Guiones de Asistencia de Clases del docente (/teacher/asistencias).
// Marcar asistencia guarda al instante: aquí el guardado se simula (fakeWrites) y no llega a la base.
import { EMAIL, fakeWrites } from "./docente-common.mjs";
export { EMAIL };
export const SCREEN = "Asistencia de Clases";
export const PATH = "/teacher/asistencias";
export const prepare = fakeWrites(["attendance_records"]);

const combo = (p, i) => p.locator("main [role=tabpanel] button[role=combobox]").nth(i);
const pick = async (page, i, name) => {
  await combo(page, i).click();
  await page.waitForTimeout(600);
  await page.getByRole("option", { name }).first().click();
  await page.waitForTimeout(1500);
};
const ready = async (page) => { await pick(page, 0, /Matematicas/); await pick(page, 1, /Momento 1|^1/); };

export const VIDEOS = {
  registrar: {
    title: "¿Cómo paso la lista de mi clase?",
    subtitle: "Asistente o inasistente",
    async run(r) {
      const p = r.page;
      r.caption("Elige la materia y el momento");
      await r.click(combo(p, 0), { after: 700 });
      await r.click(p.getByRole("option", { name: /Matematicas/ }).first(), { after: 1200 });
      await r.click(combo(p, 1), { after: 700 });
      await r.click(p.getByRole("option").first(), { after: 1600 });
      r.caption("Sale una tarjeta por estudiante. Toca «Asistente» si vino");
      await r.click(p.getByRole("button", { name: "Asistente", exact: true }).first(), { after: 1200 });
      r.caption("Si faltó, toca «Inasistente» y confírmalo");
      await r.click(p.getByRole("button", { name: "Inasistente", exact: true }).nth(1), { after: 1200 });
      await r.click(p.getByRole("button", { name: /Sí, estuvo ausente/ }), { after: 1400 });
      r.caption("Cada marca se guarda sola; arriba ves cuántos llevas");
      await r.point(p.getByText(/marcados/), { ms: 900 });
      await r.sleep(1800);
      r.caption("Con «Todos presentes» marcas a toda la sección de una vez");
      await r.point(p.getByRole("button", { name: "Todos presentes" }), { ms: 900 });
      await r.sleep(2000);
    },
  },
  historial: {
    title: "¿Cómo corrijo una asistencia de otro día?",
    subtitle: "Historial",
    async run(r) {
      const p = r.page;
      r.caption("En «Historial» eliges un día que ya pasaste la lista");
      await r.click(p.getByRole("tab", { name: "Historial" }), { after: 2000 });
      const panel = p.locator("main [role=tabpanel][data-state=active]");
      await r.click(panel.locator("button", { hasText: /^9$/ }).first(), { after: 2000 });
      r.caption("Ves la lista de ese día y puedes cambiar presente o ausente");
      await r.point(panel.getByRole("combobox").nth(1), { ms: 900 });
      await r.sleep(2600);
    },
  },
  resumen: {
    title: "¿Cómo veo quién falta más?",
    subtitle: "Resumen",
    async run(r) {
      const p = r.page;
      r.caption("En «Resumen» ves las inasistencias de cada estudiante");
      await r.click(p.getByRole("tab", { name: "Resumen" }), { after: 2200 });
      await r.point(p.getByText("Inasistencias por estudiante"), { ms: 900 });
      await r.sleep(1800);
      r.caption("También la asistencia por semana y quién falta más");
      const top = p.getByText("Estudiantes con más inasistencias");
      await top.scrollIntoViewIfNeeded().catch(() => {});
      await r.point(top, { ms: 900 });
      await r.sleep(2200);
    },
  },
};

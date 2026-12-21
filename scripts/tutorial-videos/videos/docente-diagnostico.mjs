// Guiones del Diagnóstico del docente (/teacher/materias/:assignmentId/diagnostico).
// No se pulsa «Guardar»: solo se señala (y el guardado está simulado por si acaso).
import { EMAIL, PRI, fakeWrites } from "./docente-common.mjs";
export { EMAIL };
export const SCREEN = "Diagnóstico";
export const PATH = `/teacher/materias/${PRI}/diagnostico`;
export const prepare = fakeWrites(["student_diagnoses"]);

export const VIDEOS = {
  redactar: {
    title: "¿Cómo redacto el diagnóstico de un estudiante?",
    subtitle: "Fortalezas, debilidades y aspectos a superar",
    async run(r) {
      const p = r.page;
      r.caption("Aquí ves cuántos llevas redactados y cuáles faltan");
      await r.point(p.getByText(/de \d+ redactados/), { ms: 900 });
      await r.sleep(1400);
      r.caption("Pulsa «Redactar» en el estudiante");
      await r.click(p.getByRole("button", { name: "Redactar" }).first(), { after: 1400 });
      const d = p.getByRole("dialog");
      r.caption("Escribe sus fortalezas, debilidades y lo que se trabajará");
      const box = d.locator("[contenteditable=true]").first();
      await r.type(box, "Reconoce las vocales y escribe su nombre.", { after: 700 });
      await r.focus(d, 1.1, 30);
      await r.sleep(1400);
      r.caption("Con «Guardar y siguiente» lo guardas y pasas al próximo estudiante");
      await r.point(d.getByRole("button", { name: /Guardar y siguiente/ }), { ms: 900 });
      await r.sleep(2000);
      r.camera(null);
    },
  },
  descargar: {
    title: "¿Cómo descargo los diagnósticos?",
    subtitle: "PDF de uno o de todos",
    async run(r) {
      const p = r.page;
      r.caption("Filtra los pendientes o los ya redactados");
      await r.click(p.getByRole("button", { name: "Pendientes", exact: true }), { after: 1200 });
      await r.click(p.getByRole("button", { name: "Todos", exact: true }), { after: 900 });
      r.caption("Con «PDF» descargas el de un estudiante");
      await r.point(p.getByRole("button", { name: "PDF" }).first(), { ms: 900 });
      await r.sleep(1400);
      r.caption("Y con «Descargar todos», los de toda la sección");
      await r.point(p.getByRole("button", { name: /Descargar todos/ }), { ms: 900 });
      await r.sleep(1600);
      r.caption("Arriba decides si tu firma se imprime en la boleta y el diagnóstico");
      await r.point(p.getByText(/Tu firma en la boleta/), { ms: 900 });
      await r.sleep(2000);
    },
  },
};

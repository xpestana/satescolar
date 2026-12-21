// Guiones de Mis Estudiantes (/representative/estudiantes).
import { EMAIL } from "./representante-common.mjs";
export { EMAIL };
export const SCREEN = "Estudiantes";
export const PATH = "/representative/estudiantes";

const card = (p) => p.locator("main").getByText("Código Aula:").first();

export const VIDEOS = {
  tarjeta: {
    title: "¿Qué hay en la tarjeta de cada estudiante?",
    subtitle: "Notas, aula y descargas",
    async run(r) {
      const p = r.page;
      r.caption("Cada estudiante tiene su tarjeta con su estado en el colegio");
      await r.focus(card(p), 1.4, 200);
      await r.sleep(2000);
      r.camera(null);
      r.caption("«Notas y Boletas» te lleva a sus notas de cada momento");
      await r.point(p.getByRole("button", { name: "Notas y Boletas" }).or(p.getByRole("link", { name: "Notas y Boletas" })).first(), { ms: 900 });
      await r.sleep(1500);
      r.caption("En «Descargas» bajas su carnet y su planilla de inscripción");
      await r.click(p.getByRole("button", { name: /Descargas/ }).first(), { after: 1400 });
      await r.point(p.getByRole("menuitem").first(), { ms: 800 });
      await r.sleep(1400);
      await p.keyboard.press("Escape");
      r.caption("Con «Editar» actualizas sus datos");
      await r.point(p.getByRole("button", { name: "Editar" }).or(p.getByRole("link", { name: "Editar" })).first(), { ms: 900 });
      await r.sleep(1600);
    },
  },
  "codigo-aula": {
    title: "¿Cómo entro al aula virtual de mi hijo?",
    subtitle: "El Código Aula",
    async run(r) {
      const p = r.page;
      r.caption("En la tarjeta está el «Código Aula» de tu representado");
      await r.focus(card(p), 1.5, 200);
      await r.sleep(1600);
      r.caption("Cópialo con el ícono que está a su lado");
      await r.point(card(p).locator("xpath=following::button[1]"), { ms: 900 });
      await r.sleep(1400);
      r.camera(null);
      r.caption("Luego pulsa «Aula Virtual» y pégalo para entrar");
      await r.point(p.getByRole("button", { name: "Aula Virtual" }).or(p.getByRole("link", { name: "Aula Virtual" })).first(), { ms: 1000 });
      await r.sleep(2000);
    },
  },
  agregar: {
    title: "¿Cómo agrego a otro hijo?",
    subtitle: "Agregar Estudiante",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Agregar Estudiante»");
      await r.click(p.getByRole("button", { name: /Agregar Estudiante/ }).or(p.getByRole("link", { name: /Agregar Estudiante/ })).first(), { after: 2400 });
      r.caption("Llena sus datos; los campos con * son obligatorios");
      await p.mouse.wheel(0, 500);
      await r.sleep(2000);
      await p.mouse.wheel(0, 600);
      await r.sleep(1400);
      r.caption("Al final guardas. El colegio luego lo inscribe en su grado");
      const save = p.locator("main").getByRole("button", { name: /Guardar|Registrar|Agregar/ }).last();
      await save.scrollIntoViewIfNeeded();
      await r.point(save, { ms: 1000 });
      await r.sleep(1800);
    },
  },
};

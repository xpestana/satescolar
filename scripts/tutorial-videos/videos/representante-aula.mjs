// Guiones del Aula Virtual del representante (/representative/aula-virtual/:studentId).
// Verificar el código intenta escribir intentos y un registro de acceso: aquí se simula (fakeWrites).
import { EMAIL, BACH, BACH_CODE, fakeWrites } from "./representante-common.mjs";
import { hideGuides } from "./docente-common.mjs";
export { EMAIL };
export const SCREEN = "Aula Virtual";
export const PATH = `/representative/aula-virtual/${BACH}`;
export const prepare = fakeWrites(["classroom_access_codes", "classroom_access_log"]);

const enter = async (page) => {
  await page.getByPlaceholder("Ingrese el código").fill(BACH_CODE);
  await page.getByRole("button", { name: "Verificar Acceso" }).click();
  await page.waitForTimeout(2500);
  await hideGuides(page);
};

export const VIDEOS = {
  codigo: {
    title: "¿Cómo entro al aula virtual?",
    subtitle: "Código de acceso",
    async run(r) {
      const p = r.page;
      r.caption("Para entrar te pide el «Código Aula» de tu representado");
      await r.type(p.getByPlaceholder("Ingrese el código"), BACH_CODE, { after: 600 });
      r.caption("Lo encuentras en su tarjeta, en «Estudiantes». Pulsa «Verificar Acceso»");
      await r.click(p.getByRole("button", { name: "Verificar Acceso" }), { after: 2800 });
      r.caption("Listo: ves todas sus áreas con el nombre de cada profesor");
      await r.sleep(2400);
    },
  },
  area: {
    title: "¿Qué veo dentro del aula?",
    subtitle: "Muro, actividades y calificaciones",
    setup: enter,
    async run(r) {
      const p = r.page;
      r.caption("Haz clic en un área para ver su aula");
      await r.click(p.locator("main").getByText("Matematicas", { exact: true }).first(), { after: 2400 });
      r.caption("En el muro están los anuncios del profesor");
      await r.sleep(2000);
      const tabs = p.getByRole("tab");
      if (await tabs.count()) {
        r.caption("En «Actividades» y «Calificaciones» ves las tareas, sus fechas y las notas");
        for (let i = 1; i < Math.min(await tabs.count(), 3); i++) await r.click(tabs.nth(i), { after: 2000 });
      }
      r.caption("Con «Volver a materias» regresas a la lista");
      await r.point(p.getByRole("button", { name: /Volver a materias/ }), { ms: 900 });
      await r.sleep(1800);
    },
  },
};

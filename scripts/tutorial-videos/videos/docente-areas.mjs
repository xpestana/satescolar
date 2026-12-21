// Guiones de Mis Áreas del docente (/teacher/materias). El plan de evaluación no se guarda.
import { EMAIL } from "./docente-common.mjs";
export { EMAIL };
export const SCREEN = "Mis Áreas";
export const PATH = "/teacher/materias";

const card = (p, name) => p.locator("main").getByText(name, { exact: true }).first()
  .locator("xpath=ancestor::div[contains(@class,'rounded')][1]");

export const VIDEOS = {
  areas: {
    title: "¿Dónde veo las áreas que doy?",
    subtitle: "Año escolar y momento",
    async run(r) {
      const p = r.page;
      r.caption("Aquí están todas las áreas que te asignó el colegio");
      await r.point(card(p, "Matematicas"), { ms: 900, ring: false });
      await r.sleep(1500);
      r.caption("Arriba eliges el año escolar y el momento en el que trabajas");
      await r.click(p.getByRole("button", { name: "Momento 2" }), { after: 1200 });
      await r.click(p.getByRole("button", { name: "Momento 1" }), { after: 900 });
      r.caption("Cada tarjeta dice el grado, la sección y si se evalúa con números o literales");
      await r.focus(card(p, "Matematicas"), 1.4, 60);
      await r.sleep(2600);
      r.camera(null);
      await r.sleep(500);
    },
  },
  plan: {
    title: "¿Cómo armo mi plan de evaluación?",
    subtitle: "Las evaluaciones de cada momento",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Plan de Evaluación» en el área");
      await r.click(card(p, "Matematicas").getByRole("button", { name: "Plan de Evaluación" }), { after: 1400 });
      const d = p.getByRole("dialog");
      r.caption("Ves las evaluaciones que tienes en este momento");
      await r.focus(d, 1.15, 30);
      await r.sleep(2200);
      r.caption("Para agregar una, escribe su nombre");
      await r.type(d.getByPlaceholder("Ej: Examen parcial"), "Exposición oral", { after: 300 });
      r.caption("Y pulsa «+». Con el lápiz la cambias y con la papelera la quitas");
      await r.point(d.getByPlaceholder("Ej: Examen parcial").locator("xpath=following::button[1]"), { ms: 1000 });
      await r.sleep(2400);
      r.camera(null);
    },
  },
  "plan-primaria": {
    title: "¿Y en primaria o preescolar?",
    subtitle: "Plan de clases",
    async run(r) {
      const p = r.page;
      r.caption("En primaria y preescolar el botón se llama «Plan de Clases»");
      await r.click(card(p, "1er Grado").getByRole("button", { name: "Plan de Clases" }), { after: 1400 });
      r.caption("Agregas las actividades que vas a evaluar en el momento");
      await r.focus(p.getByRole("dialog"), 1.15, 30);
      await r.sleep(2600);
      r.camera(null);
      await p.keyboard.press("Escape");
      r.caption("Ahí también tienes «Diagnóstico», para la ficha de cada estudiante");
      await r.point(card(p, "1er Grado").getByRole("button", { name: "Diagnóstico" }), { ms: 900 });
      await r.sleep(2200);
    },
  },
  "ir-notas": {
    title: "¿Cómo entro a cargar las notas?",
    subtitle: "Registrar Notas",
    async run(r) {
      const p = r.page;
      r.caption("Primero elige el momento");
      await r.point(p.getByRole("button", { name: "Momento 1" }), { ms: 800 });
      await r.sleep(1000);
      r.caption("Y pulsa «Registrar Notas» en el área");
      await r.click(card(p, "Matematicas").getByRole("button", { name: "Registrar Notas" }), { after: 3000 });
      r.caption("Se abre la lista de tus estudiantes con cada evaluación del plan");
      await r.sleep(2400);
    },
  },
};

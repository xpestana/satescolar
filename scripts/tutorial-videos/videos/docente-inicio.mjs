// Guion de la bienvenida del docente (/teacher/dashboard).
import { EMAIL } from "./docente-common.mjs";
export { EMAIL };
export const SCREEN = "Inicio";
export const PATH = "/teacher/dashboard";

const nav = (p, name) => p.locator("aside, nav").getByRole("link", { name }).first();

export const VIDEOS = {
  recorrido: {
    title: "¿Qué puedo hacer en SAT Escolar?",
    subtitle: "Tu menú de docente",
    async run(r) {
      const p = r.page;
      r.caption("Aquí ves tus áreas asignadas en el año escolar");
      await r.focus(p.getByText("Mis Áreas Asignadas"), 1.3, 160);
      await r.sleep(2000);
      r.camera(null);
      r.caption("En «Áreas» armas tu plan de evaluación y cargas las notas");
      await r.point(nav(p, "Áreas"), { ms: 900 });
      await r.sleep(1600);
      r.caption("En «Aula Virtual» publicas material y actividades para tus estudiantes");
      await r.point(nav(p, "Aula Virtual"), { ms: 900 });
      await r.sleep(1600);
      r.caption("En «Asistencias» pasas la lista de cada clase");
      await r.point(nav(p, "Asistencias"), { ms: 900 });
      await r.sleep(1600);
      r.caption("Y en «Carnet» descargas tu carnet del colegio");
      await r.point(nav(p, "Carnet"), { ms: 900 });
      await r.sleep(1800);
    },
  },
};

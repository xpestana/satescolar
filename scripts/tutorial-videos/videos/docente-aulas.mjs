// Guion de la lista de aulas del docente (/teacher/aula-virtual).
import { EMAIL } from "./docente-common.mjs";
export { EMAIL };
export const SCREEN = "Aula Virtual";
export const PATH = "/teacher/aula-virtual";

export const VIDEOS = {
  entrar: {
    title: "¿Cómo entro a mi aula virtual?",
    subtitle: "Un aula por cada área",
    async run(r) {
      const p = r.page;
      r.caption("Tienes un aula virtual por cada área que das");
      await r.point(p.getByText(/\d+ aulas en/), { ms: 900 });
      await r.sleep(1600);
      r.caption("Arriba hay una guía rápida; con «Ocultar» la cierras");
      await r.point(p.getByRole("button", { name: "Ocultar", exact: true }), { ms: 800 });
      await r.sleep(1400);
      r.caption("Haz clic en la tarjeta del área para entrar a su aula");
      await r.click(p.locator("main").getByText("Matematicas", { exact: true }).first(), { after: 3000 });
      r.caption("Ahí publicas, creas actividades y revisas entregas");
      await r.sleep(2200);
    },
  },
};

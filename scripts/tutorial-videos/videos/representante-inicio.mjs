// Guion de la bienvenida del representante (/representative/dashboard).
import { EMAIL } from "./representante-common.mjs";
export { EMAIL };
export const SCREEN = "Inicio";
export const PATH = "/representative/dashboard";

const nav = (p, name) => p.locator("aside, nav").getByRole("link", { name }).first();

export const VIDEOS = {
  recorrido: {
    title: "¿Qué puedo hacer en SAT Escolar?",
    subtitle: "El portal de tu familia",
    async run(r) {
      const p = r.page;
      r.caption("Aquí ves a los representantes y estudiantes de tu familia");
      await r.focus(p.locator("main").getByText("Inscritos en plantel"), 1.15, 380);
      await r.sleep(2000);
      r.camera(null);
      r.caption("Si tienes cuotas vencidas, te avisa aquí. «Ir a Pagos» te lleva a verlas");
      await r.point(p.getByText(/Ir a Pagos/), { ms: 900 });
      await r.sleep(1800);
      r.caption("En «Estudiantes» ves sus notas, boletas y el aula virtual");
      await r.point(nav(p, /Estudiantes/), { ms: 900 });
      await r.sleep(1500);
      r.caption("En «Representante» y «Datos» mantienes al día los datos de la familia");
      await r.point(nav(p, /Representante/), { ms: 700 });
      await r.point(nav(p, /Datos/), { ms: 700 });
      await r.sleep(1300);
      r.caption("Y en «Pagos» ves lo que debes y reportas tus pagos");
      await r.point(nav(p, /Pagos/), { ms: 900 });
      await r.sleep(1800);
    },
  },
};

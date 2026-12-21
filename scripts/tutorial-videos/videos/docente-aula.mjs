// Guiones del aula virtual de un área (/teacher/aula-virtual/:assignmentId).
// No se publica ni se crea nada: los botones finales solo se señalan.
import { EMAIL, MAT, hideGuides } from "./docente-common.mjs";
export { EMAIL };
export const SCREEN = "Aula Virtual";
export const PATH = `/teacher/aula-virtual/${MAT}`;

const tab = (p, name) => p.getByRole("tab", { name });
const toTab = (name) => async (page) => {
  await hideGuides(page);
  await page.getByRole("tab", { name }).click();
  await page.waitForTimeout(1800);
};

export const VIDEOS = {
  muro: {
    title: "¿Cómo publico un anuncio en el muro?",
    subtitle: "Muro de la clase",
    setup: hideGuides,
    async run(r) {
      const p = r.page;
      r.caption("En el «Muro» publicas avisos y material para la clase");
      await r.click(p.getByText("Publica algo para tu clase..."), { after: 900 });
      r.caption("Escribe el anuncio; el título es opcional");
      await r.type(p.getByPlaceholder("Escribe un anuncio para tu clase..."), "Mañana repasamos ecuaciones. Traigan su cuaderno.", { after: 700 });
      r.caption("Pulsa «Publicar» y tus estudiantes lo verán");
      await r.point(p.getByRole("button", { name: /Publicar/ }), { ms: 1000 });
      await r.sleep(1800);
      r.caption("Debajo están las publicaciones, con reacciones y comentarios");
      await r.point(p.getByRole("button", { name: "Comentarios" }).first(), { ms: 900 });
      await r.sleep(1800);
    },
  },
  actividad: {
    title: "¿Cómo creo una tarea o actividad?",
    subtitle: "Temas y actividades",
    setup: toTab("Trabajo"),
    async run(r) {
      const p = r.page;
      r.caption("En «Trabajo» organizas las actividades por temas o unidades");
      await r.point(p.getByRole("button", { name: "Nuevo tema" }), { ms: 900 });
      await r.sleep(1400);
      r.caption("Pulsa «Crear actividad»");
      await r.click(p.getByRole("button", { name: "Crear actividad" }), { after: 1400 });
      const d = p.getByRole("dialog");
      r.caption("Elige el tipo y el tema, y escribe el título y las instrucciones");
      await r.type(d.getByPlaceholder("Título de la actividad"), "Taller de ecuaciones", { after: 600 });
      await r.focus(d, 1.05, 20);
      await r.sleep(1600);
      r.camera(null);
      r.caption("Pon la fecha de entrega, el puntaje y, si quieres, vincúlala a tu plan de evaluación");
      await r.point(d.getByText("Vincular con Plan de Evaluación"), { ms: 900 });
      await r.sleep(2000);
      r.caption("Al final pulsas «Crear»");
      await r.point(d.getByRole("button", { name: "Crear", exact: true }), { ms: 900 });
      await r.sleep(1800);
    },
  },
  entregas: {
    title: "¿Cómo reviso las entregas?",
    subtitle: "Quién entregó y calificar",
    setup: toTab("Trabajo"),
    async run(r) {
      const p = r.page;
      r.caption("En cada actividad, el botón de entregas te muestra quién entregó");
      await r.click(p.getByTitle("Ver entregas").first(), { after: 1800 });
      r.caption("Ves cuántos entregaron, cuántos ya calificaste y cuántos faltan");
      await r.focus(p.getByText("Calificados", { exact: true }), 1.2, 340);
      await r.sleep(2600);
      r.camera(null);
      r.caption("Con «Calificar» abres la entrega, le pones nota y le dejas un comentario");
      await r.point(p.getByRole("button", { name: "Calificar" }).first(), { ms: 900 });
      await r.sleep(2200);
    },
  },
  calendario: {
    title: "¿Dónde veo las fechas y a mis estudiantes?",
    subtitle: "Calendario y Personas",
    setup: hideGuides,
    async run(r) {
      const p = r.page;
      r.caption("En «Calendario» ves las fechas de entrega de tus actividades");
      await r.click(tab(p, "Calendario"), { after: 2400 });
      r.caption("En «Personas», los estudiantes de la sección");
      await r.click(tab(p, "Personas"), { after: 2600 });
      r.caption("Con «Configurar» cambias el color, la bienvenida y las normas del aula");
      await r.click(p.getByRole("button", { name: "Configurar" }), { after: 1600 });
      await r.focus(p.getByRole("dialog"), 1.05, 20);
      await r.sleep(2400);
      r.camera(null);
      await p.keyboard.press("Escape");
      await r.sleep(500);
    },
  },
};

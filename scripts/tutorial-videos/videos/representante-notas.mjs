// Guiones de Notas y Boletas del representante (/representative/estudiante/:studentId/notas).
import { EMAIL, BACH, PRIM } from "./representante-common.mjs";
export { EMAIL };
export const SCREEN = "Notas y Boletas";
export const PATH = `/representative/estudiante/${BACH}/notas`;

export const VIDEOS = {
  momento: {
    title: "¿Cómo veo las notas de mi hijo?",
    subtitle: "Por momento",
    async run(r) {
      const p = r.page;
      r.caption("Arriba eliges el año escolar y el momento");
      await r.point(p.getByRole("button", { name: "Momento 1", exact: true }).or(p.getByRole("tab", { name: "Momento 1" })).first(), { ms: 900 });
      await r.sleep(1400);
      r.caption("Ves la nota de cada área, sus inasistencias y la condición");
      await r.focus(p.locator("main table").first(), 1.1, 30);
      await r.sleep(2600);
      r.camera(null);
      r.caption("Si un momento no tiene notas, es que el colegio aún no las publica");
      await r.click(p.getByRole("button", { name: "Momento 3", exact: true }).or(p.getByRole("tab", { name: "Momento 3" })).first(), { after: 300 });
      await p.getByText("Notas aún no publicadas").waitFor({ timeout: 15000 }).catch(() => {});
      await r.point(p.getByText("Notas aún no publicadas"), { ms: 900 });
      await r.sleep(2200);
    },
  },
  primaria: {
    title: "¿Y en primaria o preescolar?",
    subtitle: "Informe y literal",
    path: `/representative/estudiante/${PRIM}/notas`,
    async run(r) {
      const p = r.page;
      r.caption("En primaria y preescolar no hay nota del 1 al 20");
      await r.sleep(1200);
      r.caption("El docente escribe un informe y da una calificación con letra");
      await r.focus(p.getByText(/Calificación:/).first(), 1.3, 160);
      await r.sleep(2600);
      r.camera(null);
      r.caption("Debajo ves sus asistencias e inasistencias del momento");
      await r.point(p.getByText(/Inasistencias:/).first(), { ms: 900 });
      await r.sleep(1800);
    },
  },
  boleta: {
    title: "¿Cómo descargo la boleta?",
    subtitle: "Boleta en PDF",
    path: `/representative/estudiante/${PRIM}/notas`,
    async run(r) {
      const p = r.page;
      r.caption("Abajo está «Generar boleta» del momento que elegiste");
      const gen = p.getByRole("button", { name: /Generar boleta/ });
      await gen.scrollIntoViewIfNeeded();
      await r.click(gen, { after: 4500 });
      r.caption("Se abre una vista previa con el formato oficial del colegio");
      await r.sleep(2000);
      r.caption("Pulsa «Descargar PDF» para guardarla o imprimirla");
      await r.point(p.getByRole("dialog").getByRole("button", { name: /Descargar PDF/ }), { ms: 1000 });
      await r.sleep(2000);
      await p.keyboard.press("Escape");
    },
  },
  ayuda: {
    title: "¿Cómo leo las notas?",
    subtitle: "Ayuda y Definitiva Final",
    async run(r) {
      const p = r.page;
      r.caption("Si tienes dudas, abre «¿Cómo leer las notas de mi representado?»");
      await r.click(p.getByRole("button", { name: /Cómo leer/ }), { after: 1200 });
      await r.focus(p.getByText(/Los momentos\./), 1.2, 160);
      await r.sleep(3200);
      r.camera(null);
      r.caption("«Definitiva Final» es el resultado del año completo, cuando el colegio la publica");
      await r.point(p.getByRole("button", { name: "Definitiva Final" }).or(p.getByRole("tab", { name: "Definitiva Final" })).first(), { ms: 1000 });
      await r.sleep(2000);
    },
  },
};

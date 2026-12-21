// Guiones de los videos de Áreas (/registros/areas).
// Nada se guarda: «Crear Área», «Guardar Cambios» y «Suspender» solo se señalan.
export const SCREEN = "Áreas";
export const PATH = "/registros/areas";

const firstRow = (p) => p.locator("main tbody tr").first();
const dialog = (p) => p.getByRole("dialog").last();

export const VIDEOS = {
  crear: {
    title: "¿Cómo creo un área?",
    subtitle: "Las materias de tu malla curricular",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Agregar Área»");
      await r.click(p.getByRole("button", { name: "Agregar Área" }), { after: 1600 });
      r.caption("Escribe su nombre y su sigla");
      await r.point(dialog(p).getByText("Nombre del Área").first(), { ms: 800 });
      await r.sleep(900);
      r.caption("La sigla es la abreviatura que sale en las sábanas de notas");
      await r.point(dialog(p).getByText("Sigla").first(), { ms: 700 });
      await r.sleep(1700);
      r.caption("El orden define en qué puesto sale en boletas y planillas");
      await r.point(dialog(p).getByText("Orden", { exact: true }).first(), { ms: 700 });
      await r.sleep(1700);
      r.caption("Elige si es regular o GCRP, y si se evalúa con números o literales");
      await r.point(dialog(p).getByText("Tipo de Área").first(), { ms: 700 });
      await r.sleep(900);
      await r.point(dialog(p).getByText("Tipo de Evaluación").first(), { ms: 600 });
      await r.sleep(1500);
      r.caption("Decide si aparece en las boletas y en las planillas");
      await r.point(dialog(p).getByText("Mostrar en Boletas").first(), { ms: 700 });
      await r.sleep(1500);
      r.caption("Y pulsa «Crear Área»");
      await r.point(dialog(p).getByRole("button", { name: "Crear Área" }), { ms: 800 });
      await r.sleep(1500);
    },
  },
  editar: {
    title: "¿Cómo cambio un área o su orden?",
    subtitle: "Nombre, sigla y posición en la boleta",
    async run(r) {
      const p = r.page;
      r.caption("En la columna «Orden» ves en qué puesto sale cada área");
      await r.point(p.locator("main thead").getByText("Orden"), { ms: 800 });
      await r.sleep(1600);
      r.caption("Pulsa «Editar» en el área que quieras cambiar");
      await r.click(firstRow(p).getByRole("button", { name: "Editar" }), { after: 1600 });
      r.caption("Cambia el nombre, la sigla o el orden (0 = primero)");
      await r.point(dialog(p).getByText("Orden", { exact: true }).first(), { ms: 800 });
      await r.sleep(1800);
      r.caption("Y pulsa «Guardar Cambios»");
      await r.point(dialog(p).getByRole("button", { name: "Guardar Cambios" }), { ms: 800 });
      await r.sleep(1600);
    },
  },
  suspender: {
    title: "¿Cómo quito un área que ya no se dicta?",
    subtitle: "Suspenderla sin perder sus notas",
    async run(r) {
      const p = r.page;
      await r.focus(firstRow(p), 1.4, 60);
      r.caption("Con «Suspender» la quitas sin borrar sus notas");
      await r.point(firstRow(p).getByRole("button", { name: "Suspender" }), { ms: 900 });
      await r.sleep(1800);
      r.camera(null);
      r.caption("Para verlas otra vez, activa «Mostrar suspendidas»");
      await r.point(p.getByText("Mostrar suspendidas"), { ms: 900 });
      await r.sleep(1400);
      r.caption("Desde ahí la puedes volver a activar");
      await r.sleep(1600);
    },
  },
};

// Guiones de los videos de Años y Secciones (/school/configuraciones/anos-secciones).
// Nada se guarda: los formularios se cierran con «Cancelar» y el interruptor del año solo se señala.
export const SCREEN = "Años y Secciones";
export const PATH = "/school/configuraciones/anos-secciones";

const dialog = (p) => p.getByRole("dialog").last();
const yearRow = (p, y) => p.locator("main tbody tr", { hasText: y }).first();

export const VIDEOS = {
  anio: {
    title: "¿Cómo creo el año escolar nuevo?",
    subtitle: "Antes de empezar las inscripciones",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Agregar Año Escolar»");
      await r.click(p.getByRole("button", { name: "Agregar Año Escolar" }), { after: 1200 });
      const d = dialog(p);
      r.caption("Escribe solo el rango de años, por ejemplo 2027 - 2028");
      await r.type(d.locator("input").first(), "2027 - 2028");
      await r.sleep(1200);
      r.caption("Y pulsa «Guardar»: el año nuevo sale en la lista, todavía inactivo");
      await r.point(d.getByRole("button", { name: "Guardar" }), { ms: 800 });
      await r.sleep(1800);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 600 });
    },
  },
  activo: {
    title: "¿Cómo cambio el año escolar activo?",
    subtitle: "El año con el que trabaja todo el sistema",
    async run(r) {
      const p = r.page;
      r.caption("El año marcado «Activo» es con el que trabaja todo el sistema");
      await r.focus(p.locator("main table").first(), 1.3, 60);
      await r.point(yearRow(p, "2025 - 2026").getByText("Activo", { exact: true }), { ms: 800 });
      await r.sleep(1800);
      r.caption("Para cambiarlo, enciende el interruptor del otro año");
      await r.point(yearRow(p, "2026 - 2027").locator("button").first(), { ms: 900 });
      await r.sleep(2000);
      r.caption("Solo un año queda activo. Con el lápiz corriges su nombre");
      await r.point(yearRow(p, "2026 - 2027").locator("button").last(), { ms: 800 });
      await r.sleep(2000);
      r.camera(null);
    },
  },
  secciones: {
    title: "¿Cómo agrego una sección?",
    subtitle: "Por ejemplo, la sección C de 1er grado",
    async run(r) {
      const p = r.page;
      r.caption("Cada nivel tiene su botón. Pulsa el del nivel, por ejemplo Primaria");
      await r.click(p.getByRole("button", { name: "Agregar Secciones en Primaria" }), { after: 1300 });
      const d = p.getByRole("dialog", { name: /Secciones en Primaria/ });
      r.caption("Abre el grado (el primero ya sale abierto)");
      await r.point(d.locator("button", { hasText: "1er Grado" }).first(), { ms: 900 });
      r.caption("Escribe la letra de la sección y pulsa «+»");
      await r.type(d.locator("input:visible").first(), "C");
      await r.point(d.getByRole("button", { name: "+", exact: true }), { ms: 800 });
      await r.sleep(1600);
      r.caption("Las que ya existen salen abajo: haz clic en una para corregirla");
      await r.point(d.getByText("Existentes (clic para editar):"), { ms: 800 });
      await r.sleep(2000);
      await r.click(d.getByRole("button", { name: "Cerrar" }), { after: 700 });
      r.caption("Las secciones de cada nivel quedan listadas debajo de su botón");
      await r.sleep(1800);
    },
  },
};

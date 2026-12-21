// Guiones de los videos de Formularios (/school/configuraciones/formularios).
// Nada se guarda: los formularios se cierran sin guardar y los interruptores solo se señalan.
export const SCREEN = "Formularios";
export const PATH = "/school/configuraciones/formularios";
const EDITOR = "/school/configuraciones/formularios/estudiantes";

const dialog = (p) => p.getByRole("dialog").last();
const fieldRow = (p, key) => p.locator("main tbody tr", { hasText: key }).first();

export const VIDEOS = {
  cuales: {
    title: "¿Qué formularios puedo cambiar?",
    subtitle: "Representantes, estudiantes y docentes",
    async run(r) {
      const p = r.page;
      r.caption("Hay un formulario para representantes, otro para estudiantes y otro para docentes");
      await r.point(p.getByRole("button", { name: /Representantes/ }), { ms: 700 });
      await r.point(p.getByRole("button", { name: /Estudiantes/ }), { ms: 700 });
      await r.point(p.getByRole("button", { name: /Docentes/ }), { ms: 700 });
      await r.sleep(1000);
      r.caption("Son los datos que se piden al registrar a cada uno. Abre el que quieras cambiar");
      await r.click(p.getByRole("button", { name: /Estudiantes/ }), { after: 2200 });
      r.caption("Ves todos sus campos: grupo, tipo, si es obligatorio y si se muestra");
      await r.focus(p.locator("main thead"), 1.3, 80);
      await r.sleep(2400);
      r.camera(null);
    },
  },
  campo: {
    title: "¿Cómo agrego una pregunta al formulario?",
    subtitle: "Un campo nuevo, de la lista o propio",
    path: EDITOR,
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Agregar Campo»");
      await r.click(p.getByRole("button", { name: "Agregar Campo" }), { after: 1300 });
      const d = dialog(p);
      r.caption("Elige uno de la lista o escribe el tuyo");
      await r.point(d.getByRole("combobox").first(), { ms: 700 });
      await r.type(d.getByPlaceholder("Ej: Nombre del padre"), "Colegio de procedencia");
      await r.sleep(900);
      r.caption("Elige el tipo: texto, número, fecha, lista de opciones, archivo…");
      await r.point(d.getByRole("combobox").nth(1), { ms: 800 });
      await r.sleep(1200);
      r.caption("El grupo donde sale, y si es obligatorio");
      await r.point(d.getByRole("combobox").nth(2), { ms: 700 });
      await r.point(d.getByText("Requerido", { exact: true }), { ms: 700 });
      await r.sleep(1000);
      r.caption("Y pulsa «Guardar»");
      await r.point(d.getByRole("button", { name: "Guardar" }), { ms: 800 });
      await r.sleep(1400);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 600 });
    },
  },
  requerido: {
    title: "¿Cómo hago un campo obligatorio o lo oculto?",
    subtitle: "Sin borrarlo",
    path: EDITOR,
    async run(r) {
      const p = r.page;
      const row = fieldRow(p, "pais_nacimiento");
      await r.focus(row, 1.4, 60);
      r.caption("En «Requerido», haz clic en «Sí» o «No» para cambiarlo");
      await r.point(row.getByRole("button", { name: /^(Sí|No)$/ }).first(), { ms: 900 });
      await r.sleep(1800);
      r.caption("Con «Visible» lo ocultas del formulario sin borrarlo");
      await r.point(row.getByRole("switch"), { ms: 900 });
      await r.sleep(1800);
      r.caption("Con el lápiz cambias su nombre, tipo u opciones. Se guarda al momento");
      await r.point(row.locator("button").nth(-2), { ms: 800 });
      await r.sleep(2000);
      r.camera(null);
      r.caption("Los campos del sistema, como la cédula o el nombre, siempre se piden");
      await r.point(fieldRow(p, "documento").getByText("Obligatorio"), { ms: 800 });
      await r.sleep(2000);
    },
  },
  grupos: {
    title: "¿Cómo ordeno los campos en grupos?",
    subtitle: "Datos básicos, salud, tallas…",
    path: EDITOR,
    async run(r) {
      const p = r.page;
      r.caption("Los campos se agrupan en bloques. Pulsa «Gestionar Grupos»");
      await r.click(p.getByRole("button", { name: "Gestionar Grupos" }), { after: 1400 });
      const d = dialog(p);
      r.caption("Crea grupos nuevos o corrige los que hay");
      await r.point(d.getByRole("button", { name: "Nuevo Grupo" }), { ms: 800 });
      await r.sleep(1200);
      r.caption("Arrastra desde los puntos para cambiar su orden");
      await r.point(d.locator("tbody tr").first().locator("button").first(), { ms: 900 });
      await r.sleep(1800);
      await r.click(d.getByRole("button", { name: "Cerrar" }), { after: 800 });
      r.caption("Al editar un campo eliges a qué grupo pertenece");
      await r.point(p.locator("main thead").getByText("Grupo"), { ms: 800 });
      await r.sleep(1800);
    },
  },
};

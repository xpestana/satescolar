// Guiones de los videos de Inscripciones (/inscripciones).
// Nada se guarda: «Actualizar Inscripción» y «Eliminar Inscripción» solo se señalan.
export const SCREEN = "Inscripciones";
export const PATH = "/inscripciones";

const dialog = (p) => p.getByRole("dialog").last();
const combo = (p, i) => p.locator("main [role=combobox]").nth(i);

export const VIDEOS = {
  inscribir: {
    title: "¿Cómo inscribo a un estudiante en el año escolar?",
    subtitle: "Sección, tipo de inscripción y plan de pago",
    async run(r) {
      const p = r.page;
      r.caption("Aquí están los estudiantes activos del año escolar activo");
      await r.point(p.getByText("Año Escolar Activo"), { ms: 800 });
      await r.sleep(1200);
      r.caption("Los pendientes tienen el botón «Inscribir»; los inscritos, «Cambiar»");
      await r.click(p.locator("main tbody tr").first().getByRole("button", { name: /Inscribir|Cambiar/ }), { after: 2200 });
      const d = dialog(p);
      r.caption("Elige la sección");
      await r.point(d.getByText("Sección *"), { ms: 800 });
      await r.sleep(1200);
      r.caption("Si es nuevo ingreso o regular");
      await r.point(d.getByText("Tipo de Inscripción *"), { ms: 800 });
      await r.sleep(1200);
      r.caption("Y su plan de pago, si ya lo sabes: así se le crean sus cuotas");
      await r.point(d.getByText("Plan de Pago", { exact: true }), { ms: 800 });
      await r.sleep(1800);
      r.caption("Con su ficha completa, abajo aparece «Inscribir» y lo pulsas");
      await r.point(d.getByRole("button", { name: "Cancelar" }), { ring: false, ms: 900 });
      await r.sleep(1800);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 700 });
    },
  },
  faltan: {
    title: "¿Por qué no me deja inscribirlo?",
    subtitle: "Le faltan datos en su ficha",
    async run(r) {
      const p = r.page;
      const row = p.locator("main tbody tr.bg-amber-50\\/60, main tbody tr.bg-red-50\\/60").first();
      r.caption("Las filas amarillas o rojas tienen datos sin completar");
      await r.focus(row, 1.3, 40);
      await r.sleep(1600);
      r.camera(null);
      await r.click(row.getByRole("button", { name: /Inscribir|Cambiar/ }), { after: 2200 });
      const d = dialog(p);
      r.caption("Al abrirlo te dice qué datos faltan, de quién son, y no deja inscribirlo");
      await r.point(d.getByText("Faltan datos por completar antes de inscribir:"), { ms: 900 });
      await r.sleep(2000);
      r.caption("Complétalos con estos botones y luego vuelve a inscribirlo");
      await r.point(d.getByRole("button", { name: "Modificar Estudiante" }), { ms: 800 });
      await r.point(d.getByRole("button", { name: "Modificar Representante" }), { ms: 700 });
      await r.point(d.getByRole("button", { name: "Modificar Familia" }), { ms: 700 });
      await r.sleep(1400);
      r.caption("Los datos que se piden se eligen en Ajustes › Planilla de Inscripción");
      await r.sleep(1800);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 700 });
    },
  },
  pendientes: {
    title: "¿Cómo veo quién falta por inscribir?",
    subtitle: "Contadores, colores y filtro",
    async run(r) {
      const p = r.page;
      r.caption("Arriba ves cuántos están inscritos y cuántos faltan");
      await r.point(p.getByText("Pendientes por Inscribir"), { ms: 900 });
      await r.sleep(1600);
      r.caption("El color de cada fila dice si falta inscribirlo o completar sus datos");
      await r.focus(p.getByText("Leyenda:").locator(".."), 1.5, 30);
      await r.sleep(2600);
      r.camera(null);
      r.caption("Para ver solo los que faltan, elige «Pendientes»");
      await r.click(combo(p, 0), { after: 700 });
      await r.click(p.getByRole("option", { name: "Pendientes" }), { after: 2000 });
      r.caption("Con «Todos» vuelves a ver la lista completa");
      await r.click(combo(p, 0), { after: 600 });
      await r.click(p.getByRole("option", { name: "Todos" }), { after: 1400 });
    },
  },
  menu: {
    title: "¿Cómo corrijo sus datos o descargo la planilla?",
    subtitle: "El menú de cada estudiante",
    async run(r) {
      const p = r.page;
      const row = p.locator("main tbody tr").first();
      r.caption("Los tres puntos de la fila abren más opciones");
      await r.click(row.locator("button:has(svg.lucide-ellipsis), button:has(svg.lucide-more-horizontal)").first(), { after: 900 });
      r.caption("Corregir la ficha del estudiante, de su familia o de su representante principal");
      await r.point(p.getByRole("menuitem", { name: "Editar Estudiante" }), { ms: 700 });
      await r.point(p.getByRole("menuitem", { name: "Editar Familia" }), { ms: 600 });
      await r.point(p.getByRole("menuitem", { name: "Editar Representante Principal" }), { ms: 600 });
      await r.sleep(1200);
      r.caption("Descargar su planilla de inscripción en PDF");
      await r.point(p.getByRole("menuitem", { name: "Descargar Planilla" }), { ms: 800 });
      await r.sleep(1600);
      r.caption("O eliminar la inscripción si se hizo por error");
      await r.point(p.getByRole("menuitem", { name: "Eliminar Inscripción" }), { ms: 800 });
      await r.sleep(1600);
      await p.keyboard.press("Escape");
      await r.sleep(500);
    },
  },
  lista: {
    title: "¿Cómo saco la lista de inscritos de un grado?",
    subtitle: "Filtrar, elegir columnas y exportar",
    async run(r) {
      const p = r.page;
      r.caption("Busca por nombre o cédula, o elige un grado");
      await r.point(p.getByPlaceholder("Buscar por nombre, cédula o familia..."), { ms: 800 });
      await r.click(combo(p, 2), { after: 700 });
      await r.click(p.getByRole("option").nth(5), { after: 1800 });
      r.caption("En «Columnas» eliges qué datos se ven");
      await r.click(p.getByRole("button", { name: "Columnas" }), { after: 1600 });
      await p.keyboard.press("Escape");
      await r.sleep(400);
      r.caption("Y con «Exportar» la descargas en PDF o Excel");
      await r.click(p.getByRole("button", { name: "Exportar" }), { after: 700 });
      await r.point(p.getByRole("menuitem", { name: "Exportar PDF" }), { ms: 700 });
      await r.point(p.getByRole("menuitem", { name: "Exportar Excel" }), { ms: 700 });
      await r.sleep(1400);
      await p.keyboard.press("Escape");
      await r.sleep(500);
    },
  },
};

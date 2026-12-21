// Guiones de los videos de Registro de Asistencias (/utilidades/asistencias). Solo consulta.
export const SCREEN = "Registro de Asistencias";
export const PATH = "/utilidades/asistencias";

// Columnas visibles: solo nombre, cédula y datos de la clase (el formulario trae datos de salud).
const SCHOOL = "d743589d-6a26-474e-8cad-873909885851";
// Mismo orden que las columnas visibles: el nombre primero.
const cols = (type, keys) => ({
  [`att-cols-${SCHOOL}-${type}`]: JSON.stringify(keys),
  [`att-order-${SCHOOL}-${type}`]: JSON.stringify(keys),
});
export const STORAGE = {
  ...cols("student", ["fd_primer_nombre", "fd_primer_apellido", "document_id", "fd_nivel_grado", "subject_name", "momento"]),
  ...cols("teacher", ["fd_primer_nombre", "fd_primer_apellido", "document_id", "fd_cargo"]),
  ...cols("representative", ["fd_primer_nombre", "fd_primer_apellido", "document_id"]),
};

const period = (p) => p.locator("main [role=tabpanel] button[role=combobox]").first();
const pickPeriod = async (page, name) => {
  await period(page).click();
  await page.waitForTimeout(600);
  await page.getByRole("option", { name }).click();
  await page.waitForTimeout(2500);
};
const lastMonth = (page) => pickPeriod(page, "Último mes");

export const VIDEOS = {
  consultar: {
    title: "¿Cómo veo quién asistió?",
    subtitle: "Estudiantes, docentes y representantes",
    async run(r) {
      const p = r.page;
      r.caption("Elige si quieres ver estudiantes, docentes o representantes");
      await r.point(p.getByRole("tablist").first(), { ms: 900 });
      await r.sleep(1200);
      r.caption("Elige el período: hoy, 7 días, un mes o más");
      await r.click(period(p), { after: 700 });
      await r.click(p.getByRole("option", { name: "Último mes" }), { after: 2000 });
      r.caption("Cada fila es una asistencia, con su fecha y hora");
      await r.focus(p.locator("main tbody tr").first(), 1.15, 60);
      await r.sleep(2000);
      r.camera(null);
      r.caption("«Estado» dice si estuvo presente o ausente");
      await r.point(p.locator("main thead").getByText("Estado"), { ms: 800 });
      await r.sleep(1600);
      r.caption("«Tipo» dice si se tomó con QR o a mano por el docente");
      await r.point(p.locator("main thead").getByText("Tipo"), { ms: 800 });
      await r.sleep(1800);
      r.caption("En los estudiantes ves también la materia y el momento");
      await r.point(p.locator("main thead").getByText("Materia"), { ms: 800 });
      await r.sleep(1800);
    },
  },
  buscar: {
    title: "¿Cómo busco la asistencia de una persona?",
    subtitle: "Por nombre o cédula",
    setup: lastMonth,
    async run(r) {
      const p = r.page;
      const name = (await p.locator("main tbody tr").first().locator("td").nth(1).innerText()).trim();
      r.caption("Escribe el nombre, el apellido o la cédula");
      await r.type(p.getByPlaceholder("Buscar por nombre o documento..."), name, { after: 2200 });
      r.caption("Ves solo sus asistencias del período elegido");
      await r.point(p.locator("main tbody tr").first(), { ms: 900, ring: false });
      await r.sleep(1600);
      r.caption("Abajo, el total de registros encontrados");
      await r.point(p.getByText(/registro\(s\)/), { ms: 800 });
      await r.sleep(1800);
    },
  },
  columnas: {
    title: "¿Cómo elijo qué columnas se ven?",
    subtitle: "Mostrar, ocultar y ordenar",
    setup: lastMonth,
    async run(r) {
      const p = r.page;
      r.caption("En «Columnas» eliges qué datos mostrar");
      await r.click(p.getByRole("button", { name: "Columnas" }), { after: 1000 });
      r.caption("Marca o desmarca cada dato del formulario");
      await r.click(p.locator("[data-radix-popper-content-wrapper] label").filter({ hasText: /^Género$/ }).getByRole("checkbox"), { after: 1200 });
      r.caption("Fecha, hora, tipo y estado siempre se ven");
      await r.point(p.getByText(/siempre visibles/), { ms: 800 });
      await r.sleep(1600);
      await p.keyboard.press("Escape");
      r.caption("Para cambiar el orden, arrastra el título de una columna");
      await r.point(p.locator("main thead th").first(), { ms: 900 });
      await r.sleep(2000);
      r.caption("La pantalla recuerda tus columnas para la próxima vez");
      await r.sleep(1800);
    },
  },
  exportar: {
    title: "¿Cómo descargo las asistencias?",
    subtitle: "Excel o PDF",
    setup: lastMonth,
    async run(r) {
      const p = r.page;
      r.caption("Primero filtra el período, la búsqueda y las columnas");
      await r.point(period(p), { ms: 800 });
      await r.sleep(1200);
      r.caption("Luego pulsa «Exportar» y elige Excel o PDF");
      await r.click(p.getByRole("button", { name: "Exportar" }), { after: 900 });
      await r.point(p.getByRole("button", { name: "Excel" }), { ms: 700 });
      await r.sleep(800);
      await r.point(p.getByRole("button", { name: "PDF" }), { ms: 700 });
      await r.sleep(1200);
      r.caption("Se descargan todos los registros del filtro, no solo esta página");
      await r.sleep(2200);
      r.caption("El PDF lleva el membrete del colegio de tus planillas");
      await r.sleep(2000);
    },
  },
};

// Guiones de los videos del Centro de Consultas (/registros/centro-consultas).
// Solo consulta: «Marcar como principal» y el bloqueo de notas solo se señalan.
export const SCREEN = "Centro de Consultas";
export const PATH = "/registros/centro-consultas";

const btn = (row, icon) => row.locator(`button:has(svg.lucide-${icon})`).first();
const search = (p) => p.getByPlaceholder("Buscar en todos los campos...");

export const VIDEOS = {
  buscar: {
    title: "¿Cómo encuentro cualquier dato de un estudiante?",
    subtitle: "Una búsqueda en todos los campos",
    async run(r) {
      const p = r.page;
      r.caption("Aquí están todos los datos de las fichas, en una sola tabla");
      await r.sleep(1000);
      r.caption("Escribe lo que buscas: un nombre, una cédula, un municipio…");
      await r.type(search(p), "Ejido", { after: 2400 });
      r.caption("Salen solo los estudiantes que tienen ese dato");
      await r.sleep(1400);
      await search(p).fill("");
      r.caption("También puedes filtrar por año escolar y por grado");
      await r.point(p.locator("main [role=combobox]").nth(0), { ms: 800 });
      await r.point(p.locator("main [role=combobox]").nth(1), { ms: 800 });
      await r.sleep(1400);
    },
  },
  fichas: {
    title: "¿Qué puedo hacer desde cada fila?",
    subtitle: "Ver, editar, carnet y notas",
    async run(r) {
      const p = r.page;
      const row = p.locator("main tbody tr").first();
      await r.focus(row, 1.5, 60);
      r.caption("El ojo muestra su ficha completa");
      await r.point(btn(row, "eye"), { ms: 800 });
      await r.sleep(1200);
      r.caption("El lápiz la corrige");
      await r.point(btn(row, "square-pen"), { ms: 700 });
      await r.sleep(1100);
      r.caption("Aquí descargas su carnet");
      await r.point(btn(row, "id-card"), { ms: 700 });
      await r.sleep(1100);
      r.caption("Y el candado bloquea sus notas y boleta para el representante");
      await r.point(row.locator("button").last(), { ms: 700 });
      await r.sleep(1700);
      r.camera(null);
    },
  },
  tipos: {
    title: "¿Puedo consultar representantes y docentes?",
    subtitle: "Cambia de pestaña",
    async run(r) {
      const p = r.page;
      r.caption("Arriba eliges qué consultar: estudiantes, representantes o docentes");
      await r.click(p.getByRole("tab", { name: "Representantes" }), { after: 2500 });
      r.caption("En representantes puedes ver solo los principales o los demás");
      await r.point(p.getByRole("button", { name: "Principales", exact: true }), { ms: 800 });
      await r.point(p.getByRole("button", { name: "No principales" }), { ms: 700 });
      await r.sleep(1400);
      r.caption("La estrella de cada fila marca al representante principal de la familia");
      await r.point(btn(p.locator("main tbody tr").first(), "star"), { ms: 800 });
      await r.sleep(1500);
      r.caption("Y en «Docentes», los datos de tus profesores");
      await r.click(p.getByRole("tab", { name: "Docentes" }), { after: 2400 });
    },
  },
  exportar: {
    title: "¿Cómo saco un listado con solo los datos que necesito?",
    subtitle: "Columnas y exportar",
    async run(r) {
      const p = r.page;
      r.caption("En «Columnas» marcas los datos que quieres ver");
      await r.click(p.getByRole("button", { name: "Columnas" }), { after: 1800 });
      await p.keyboard.press("Escape");
      await r.sleep(400);
      r.caption("Arrastra los encabezados para cambiar el orden de las columnas");
      await r.point(p.locator("main thead th").nth(2), { ms: 900 });
      await r.sleep(1600);
      r.caption("Y con «Exportar» lo descargas en CSV, Excel o PDF");
      await r.click(p.getByRole("button", { name: "Exportar" }), { after: 900 });
      await r.point(p.getByRole("button", { name: /Excel/ }).last(), { ms: 800 });
      await r.sleep(1400);
      r.caption("Se exporta lo que está filtrado, con las columnas que marques");
      await r.sleep(1600);
      await p.keyboard.press("Escape");
      await r.sleep(500);
    },
  },
  matricula: {
    title: "¿Cómo saco la matrícula por edad y sexo?",
    subtitle: "Estadística de matrícula",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Estadística de matrícula»");
      await r.click(p.getByRole("tab", { name: "Estadística de matrícula" }), { after: 3500 });
      r.caption("Elige el año escolar, y si quieres un grado o una sección");
      await r.point(p.getByText("Año Escolar", { exact: true }), { ms: 800 });
      await r.point(p.getByText("Grado / Año", { exact: true }), { ms: 700 });
      await r.point(p.getByText("Sección", { exact: true }), { ms: 700 });
      await r.sleep(1200);
      r.caption("Cada sección muestra cuántos estudiantes hay por edad y sexo, y por documento");
      await r.focus(p.locator("main table").first(), 1.3, 40);
      await r.sleep(2600);
      r.camera(null);
      r.caption("Si falta un dato (como el sexo), te avisa para que lo completes en la ficha");
      await r.point(p.getByText(/datos incompletos/).first(), { ms: 900 });
      await r.sleep(1800);
      r.caption("Y la descargas para entregarla");
      await r.point(p.getByRole("button", { name: /PDF/ }).first(), { ms: 800 });
      await r.sleep(1500);
    },
  },
};

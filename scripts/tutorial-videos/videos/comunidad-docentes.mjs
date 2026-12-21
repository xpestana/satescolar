// Guiones de los videos de Docentes (/registros/docentes).
// Nada se guarda: «Guardar», «Suspender» y el reenvío del correo solo se señalan.
export const SCREEN = "Docentes";
export const PATH = "/registros/docentes";

const btn = (row, icon) => row.locator(`button:has(svg.lucide-${icon})`).first();
const firstRow = (p) => p.locator("main tbody tr").first();
const dialog = (p) => p.getByRole("dialog").last();

export const VIDEOS = {
  agregar: {
    title: "¿Cómo registro un docente?",
    subtitle: "Su ficha y su acceso al sistema",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Agregar Docente»");
      await r.click(p.getByRole("button", { name: "Agregar Docente" }), { after: 3000 });
      r.caption("Llena su ficha: documento, nombres, contacto, cargo…");
      await r.point(p.getByText("Datos Básicos").first(), { ms: 900 });
      await r.sleep(1600);
      r.caption("Con su correo entra al sistema para cargar notas y ver sus clases");
      await r.point(p.getByText("Correo Electrónico").first(), { ms: 900 });
      await r.sleep(1800);
      r.caption("Al final pulsas «Guardar»");
      await r.point(p.getByRole("button", { name: "Guardar", exact: true }), { ms: 900 });
      await r.sleep(1600);
    },
  },
  ver: {
    title: "¿Cómo veo o corrijo los datos de un docente?",
    subtitle: "Su ficha y su carnet",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      r.caption("Con el ojo ves toda su ficha");
      await r.click(btn(row, "eye"), { after: 2600 });
      await r.sleep(1000);
      await p.keyboard.press("Escape");
      await r.sleep(500);
      await r.focus(row, 1.4, 60);
      r.caption("Con el lápiz corriges sus datos");
      await r.point(btn(row, "square-pen"), { ms: 900 });
      await r.sleep(1400);
      r.caption("Y aquí descargas su carnet");
      await r.point(btn(row, "id-card"), { ms: 800 });
      await r.sleep(1600);
      r.camera(null);
    },
  },
  acceso: {
    title: "¿El docente no puede entrar al sistema?",
    subtitle: "Contraseña nueva o reenviar la bienvenida",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      await r.focus(row, 1.4, 60);
      r.caption("El sobre le reenvía el correo de bienvenida con su usuario");
      await r.point(btn(row, "mail"), { ms: 900 });
      await r.sleep(1700);
      r.caption("Con la llave le pones una contraseña nueva");
      await r.point(btn(row, "key-round"), { ms: 800 });
      r.camera(null);
      await r.click(btn(row, "key-round"), { after: 1500 });
      const d = dialog(p);
      r.caption("Escríbela o genera una, y guárdala. Luego se la das al docente");
      await r.point(d.getByTitle("Generar contraseña"), { ms: 900 });
      await r.sleep(1800);
      await p.keyboard.press("Escape");
      await r.sleep(600);
    },
  },
  suspender: {
    title: "¿Qué hago si un docente deja el colegio?",
    subtitle: "Suspenderlo sin borrar sus datos",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      await r.focus(row, 1.4, 60);
      r.caption("Pulsa el botón naranja para suspenderlo");
      await r.point(btn(row, "ban"), { ms: 900 });
      await r.sleep(1600);
      r.caption("Ya no puede entrar al sistema, pero su ficha y sus notas se guardan");
      await r.point(row.getByText(/^(Activo|Suspendido)$/), { ms: 900 });
      await r.sleep(1800);
      r.caption("Si vuelve, lo reactivas con el mismo botón");
      await r.point(btn(row, "ban"), { ms: 700 });
      await r.sleep(1500);
      r.camera(null);
    },
  },
  lista: {
    title: "¿Cómo saco la lista de docentes?",
    subtitle: "Buscar, elegir columnas y exportar",
    async run(r) {
      const p = r.page;
      r.caption("Busca por cualquier dato: nombre, cédula, cargo…");
      await r.type(p.getByPlaceholder("Buscar docentes..."), "Coordinación", { after: 1800 });
      await p.getByPlaceholder("Buscar docentes...").fill("");
      await r.sleep(600);
      r.caption("En «Columnas» eliges qué datos se ven");
      await r.click(p.getByRole("button", { name: "Columnas" }), { after: 1600 });
      await p.keyboard.press("Escape");
      await r.sleep(400);
      r.caption("Y con «Exportar» la descargas en CSV, Excel o PDF, con las columnas que marques");
      await r.click(p.getByRole("button", { name: "Exportar" }), { after: 900 });
      await r.point(p.getByRole("button", { name: "Excel" }), { ms: 700 });
      await r.point(p.getByText("Columnas a exportar"), { ms: 800 });
      await r.sleep(1600);
      await p.keyboard.press("Escape");
      await r.sleep(500);
    },
  },
};

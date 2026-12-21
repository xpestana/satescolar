// Guiones de los videos de Formatos (/formatos): facturas y boletas.
// Nada se guarda: los editores se cierran con «Cancelar» o Escape.
export const SCREEN = "Formatos";
export const PATH = "/formatos";

const tab = (p, name) => p.locator("main [role=tab]", { hasText: name }).first();
const dialog = (p) => p.getByRole("dialog").last();

export const VIDEOS = {
  factura: {
    title: "¿Cómo ajusto la factura a mi talonario?",
    subtitle: "Dónde se imprime cada dato",
    async run(r) {
      const p = r.page;
      r.caption("Aquí diseñas dónde se imprime cada dato sobre tu factura física");
      await r.point(p.getByText(/Diseña visualmente dónde imprimir/), { ms: 900 });
      await r.sleep(1200);
      r.caption("Pulsa «Editar» en tu plantilla");
      await r.click(p.getByRole("button", { name: "Editar" }).first(), { after: 1800 });
      const d = dialog(p);
      r.caption("Elige el tamaño del papel o escribe sus medidas");
      await r.point(d.getByRole("button", { name: "Carta" }), { ms: 800 });
      await r.sleep(1000);
      r.caption("Marca los datos que se imprimen: fecha, nombre, cédula, estudiante…");
      await r.point(d.getByText("Nombre / Razón Social").first(), { ms: 900 });
      await r.sleep(1200);
      r.caption("Y arrástralos en la hoja hasta su lugar");
      await r.focus(d.getByText(/Arrastra para mover/).locator("xpath=.."), 1.3, 40);
      await r.sleep(2200);
      r.camera(null);
      r.caption("Al final pulsas «Guardar cambios»");
      await r.point(d.getByRole("button", { name: "Guardar cambios" }), { ms: 900 });
      await r.sleep(1400);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 700 });
    },
  },
  calibrar: {
    title: "¿Cómo hago que caiga justo en la factura?",
    subtitle: "Factura de fondo y hoja de calibración",
    async run(r) {
      const p = r.page;
      await r.click(p.getByRole("button", { name: "Editar" }).first(), { after: 1800 });
      const d = dialog(p);
      r.caption("Sube una foto de tu factura en blanco para ubicar los datos encima");
      await r.point(d.getByText("Subir factura en blanco").first(), { ms: 900 });
      await r.sleep(1800);
      r.caption("Imprime la hoja de calibración para medir dónde cae cada dato");
      await r.point(d.getByText(/Hoja de calibración/).first(), { ms: 900 });
      await r.sleep(1800);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 800 });
      r.caption("Con «Preview» ves la factura con datos de ejemplo");
      await r.click(p.getByRole("button", { name: "Preview" }).first(), { after: 2200 });
      await r.sleep(1400);
      await p.keyboard.press("Escape");
      await r.sleep(600);
    },
  },
  boleta: {
    title: "¿Cómo cambio el diseño de la boleta?",
    subtitle: "Colores, secciones y tamaño de hoja",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Formato de Boletas»");
      await r.click(tab(p, "Formato de Boletas"), { after: 1500 });
      r.caption("Cada plantilla dice para qué grados se usa");
      await r.point(p.getByText("1er Grado", { exact: true }).first(), { ms: 900 });
      await r.sleep(1400);
      r.caption("Con «Editar» cambias colores, secciones y tamaño de la hoja");
      await r.point(p.getByRole("button", { name: "Editar" }).first(), { ms: 900 });
      await r.sleep(1400);
      r.caption("Con «Nueva plantilla» haces otra, por ejemplo para bachillerato");
      await r.point(p.getByRole("button", { name: "Nueva plantilla" }), { ms: 900 });
      await r.sleep(1800);
    },
  },
};

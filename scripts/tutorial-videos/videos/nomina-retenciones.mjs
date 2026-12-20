// Guiones de los videos de Retenciones (/pagos/nomina/retenciones).
// Nunca se pulsan Marcar declaradas/enteradas, Deshacer estado ni el sobre: solo se señalan.
import { NOMINA_STORAGE, card } from "./nomina-storage.mjs";

export const SCREEN = "Retenciones";
export const PATH = "/pagos/nomina/retenciones";
export const STORAGE = NOMINA_STORAGE;

const panel = (p) => p.locator("[role=tabpanel][data-state=active]");
const firstRow = (p) => panel(p).locator("tbody tr").first();

export const VIDEOS = {
  iva: {
    title: "¿Qué muestran las retenciones de IVA?",
    subtitle: "Por quincena, con el total a enterar",
    async run(r) {
      const p = r.page;
      r.caption("Elige la quincena: cada retención cuenta según su fecha de pago");
      await r.click(panel(p).getByRole("combobox").first(), { after: 1300 });
      await r.sleep(800);
      await p.keyboard.press("Escape");
      await r.sleep(400);
      r.caption("«Total a enterar»: lo que debes pagar al SENIAT en esa quincena");
      await r.point(card(p, "Total a enterar (IVA)"), { ms: 900 });
      await r.sleep(1600);
      await r.focus(firstRow(p), 1.2, 40);
      r.caption("Cada fila: comprobante, a quién se le retuvo, la factura y el monto");
      await r.point(firstRow(p).locator("td").nth(2), { ms: 800 });
      await r.sleep(1600);
      r.caption("El estado dice si está emitida, declarada o enterada");
      await r.point(firstRow(p).getByText(/Emitida|Declarada|Enterada/), { ms: 800 });
      await r.sleep(1800);
      r.camera(null);
      await r.sleep(400);
    },
  },
  comprobante: {
    title: "¿Cómo descargo o envío un comprobante de retención?",
    subtitle: "En PDF o por correo al proveedor",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      await r.focus(row.locator("td").last(), 1.5, 120);
      r.caption("Con la flecha descargas el comprobante en PDF");
      await r.point(row.getByTitle("Descargar comprobante"), { ms: 800 });
      await r.sleep(1700);
      r.caption("Con el sobre se lo envías por correo al proveedor");
      await r.point(row.getByTitle("Enviar por correo"), { ms: 800 });
      await r.sleep(2000);
      r.camera(null);
      await r.sleep(400);
    },
  },
  declarar: {
    title: "¿Cómo declaro y marco lo enterado?",
    subtitle: "Excel de la declaración, declaradas y enteradas",
    async run(r) {
      const p = r.page;
      r.caption("Descarga el «Excel de la declaración» y declara en el portal del SENIAT");
      await r.point(panel(p).getByRole("button", { name: /Excel de la declaración/ }), { ms: 900 });
      await r.sleep(1800);
      r.caption("Luego selecciona las retenciones que declaraste");
      await r.click(firstRow(p).getByLabel("Seleccionar retención"), { after: 1000 });
      r.caption("Pulsa «Marcar declaradas» y escribe el N° de declaración");
      await r.point(panel(p).getByRole("button", { name: "Marcar declaradas" }), { ms: 900 });
      await r.sleep(1700);
      r.caption("Cuando hagas el pago, «Marcar enteradas» con la referencia");
      await r.point(panel(p).getByRole("button", { name: "Marcar enteradas" }), { ms: 900 });
      await r.sleep(1700);
      r.caption("Si te equivocas, «Deshacer estado» vuelve un paso atrás");
      await r.point(panel(p).getByRole("button", { name: /Deshacer estado/ }), { ms: 900 });
      await r.sleep(1800);
    },
  },
  islr: {
    title: "¿Dónde veo las retenciones de ISLR?",
    subtitle: "Por mes: proveedores y personal (AR-I)",
    async run(r) {
      const p = r.page;
      r.caption("Pasa a la pestaña «ISLR»");
      await r.click(p.getByRole("tab", { name: "ISLR", exact: true }), { after: 1800 });
      r.caption("Aquí se cuentan por mes");
      await r.point(panel(p).getByRole("combobox").first(), { ms: 800 });
      await r.sleep(1200);
      r.caption("Salen los proveedores y también el personal, según el % de su AR-I");
      await r.focus(panel(p).locator("tbody"), 1.15, 40);
      await r.point(panel(p).getByText("Sueldos y salarios").first(), { ms: 800 });
      await r.sleep(2200);
      r.camera(null);
      r.caption("Se declara y se marca igual que el IVA");
      await r.sleep(1600);
    },
  },
  anual: {
    title: "¿Cómo saco el comprobante anual de ISLR?",
    subtitle: "El AR-C de cada trabajador",
    async run(r) {
      const p = r.page;
      r.caption("Pasa a la pestaña «Comprobante anual»");
      await r.click(p.getByRole("tab", { name: "Comprobante anual" }), { after: 1800 });
      r.caption("Elige el año");
      await r.point(panel(p).getByRole("combobox").first(), { ms: 800 });
      await r.sleep(1000);
      const row = firstRow(p);
      await r.focus(row, 1.25, 40);
      r.caption("Cada trabajador con lo pagado y lo retenido en el año");
      await r.sleep(1800);
      r.caption("Pulsa la flecha para descargar su comprobante anual");
      await r.point(row.getByTitle(/Descargar comprobante anual/).or(row.getByRole("button").last()).first(), { ms: 900 });
      await r.sleep(2000);
      r.camera(null);
      await r.sleep(400);
    },
  },
};

// Guiones de los videos de Correos enviados (/pagos/nomina/correos). El colegio demo de dev no
// tiene correos de nómina: se muestran correos de ejemplo inventados (fake-email-log.mjs).
import { NOMINA_STORAGE, card } from "./nomina-storage.mjs";
import { fakeEmailLog } from "./fake-email-log.mjs";

export const SCREEN = "Correos enviados";
export const PATH = "/pagos/nomina/correos";
export const STORAGE = NOMINA_STORAGE;
export const prepare = fakeEmailLog;

const search = (p) => p.getByPlaceholder("Nombre, correo, asunto o referencia");
const filter = (p, label) => p.getByText(label, { exact: true }).locator("xpath=following::button[@role='combobox'][1]");

export const VIDEOS = {
  resumen: {
    title: "¿Qué correos de nómina se registran?",
    subtitle: "Recibos, comprobantes de retención y reportes mensuales",
    async run(r) {
      const p = r.page;
      await r.focus(card(p, "Total").locator("xpath=.."), 1.3, 40);
      r.caption("Arriba, cuántos correos se enviaron en las fechas elegidas");
      await r.point(card(p, "Enviado"), { ms: 700 });
      await r.sleep(800);
      r.caption("«Falló»: el servidor de correo dio un error");
      await r.point(card(p, "Falló"), { ms: 700 });
      await r.sleep(1000);
      r.caption("«No enviado»: la persona no tenía correo");
      await r.point(card(p, "No enviado"), { ms: 700 });
      await r.sleep(1200);
      r.camera(null);
      r.caption("Abajo, cada correo: fecha, tipo, a quién y su estado");
      await r.point(p.locator("tbody tr").first().locator("td").nth(1), { ms: 800 });
      await r.sleep(2000);
    },
  },
  buscar: {
    title: "¿Cómo busco un correo enviado?",
    subtitle: "Por nombre, fechas, tipo o estado",
    async run(r) {
      const p = r.page;
      r.caption("Busca por nombre, correo, asunto o N° de comprobante");
      await r.type(search(p), "bello", { after: 1700 });
      await r.fill(search(p), "", { after: 600 });
      r.caption("Elige las fechas: por defecto sale el mes actual");
      await r.point(p.getByText("Desde", { exact: true }), { ms: 700 });
      await r.point(p.getByText("Hasta", { exact: true }), { ms: 700 });
      await r.sleep(900);
      r.caption("O filtra por tipo, estado, categoría u origen");
      await r.click(filter(p, "Estado"), { after: 1200 });
      await r.click(p.getByRole("option", { name: "Falló" }), { after: 1600 });
      r.caption("«Limpiar filtros» vuelve a mostrar todo");
      await r.click(p.getByRole("button", { name: /Limpiar filtros/ }), { after: 1500 });
    },
  },
  detalle: {
    title: "¿Cómo veo un correo tal como se envió?",
    subtitle: "Destinatarios, adjuntos y el mensaje",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa un correo de la lista");
      await r.click(p.locator("tbody tr").nth(1), { after: 1800 });
      const d = p.getByRole("dialog").last();
      r.caption("Ves a quién se envió, cuándo, quién lo envió y los adjuntos");
      await r.point(d.getByText("Destinatario(s)"), { ms: 700 });
      await r.point(d.getByText("Adjuntos"), { ms: 700 });
      await r.sleep(1400);
      r.caption("Y abajo, el mensaje tal como le llegó");
      await r.point(d.getByText("Mensaje", { exact: true }), { ms: 800 });
      await r.sleep(2200);
      await p.keyboard.press("Escape");
      await r.sleep(500);
    },
  },
  excel: {
    title: "¿Cómo descargo el reporte de correos?",
    subtitle: "En Excel, con el logo del colegio",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Descargar Excel»");
      await r.point(p.getByRole("button", { name: /Descargar Excel/ }), { ms: 900 });
      await r.sleep(1500);
      r.caption("Sale con el logo, los filtros que elegiste y el total por estado");
      await r.sleep(2400);
    },
  },
};

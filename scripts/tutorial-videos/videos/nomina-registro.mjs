// Guiones de los videos de Registro de Nómina (/pagos/nomina/registro).
// Nunca se pulsan Registrar pago, Aprobar, Pagar, Anular ni el sobre: solo se señalan.
import { NOMINA_STORAGE } from "./nomina-storage.mjs";

export const SCREEN = "Registro de Nómina";
export const PATH = "/pagos/nomina/registro";
export const STORAGE = NOMINA_STORAGE;

const period = (p) => p.getByRole("combobox").first();
const rowWith = (p, text) => p.locator("tbody tr", { hasText: text }).first();
const dialog = (p) => p.getByRole("dialog").last();

/** Cambia al período de noviembre, que tiene pagos en borrador, aprobados y pagados. */
async function november(r, caption = true) {
  const p = r.page;
  if (caption) r.caption("Elige el período");
  await r.click(period(p), { after: 1000 });
  await r.click(p.getByRole("option", { name: "2da quincena noviembre 2026" }), { after: 1800 });
}

export const VIDEOS = {
  periodo: {
    title: "¿Cómo elijo la quincena o el mes a pagar?",
    subtitle: "El período, el buscador y el filtro por categoría",
    async run(r) {
      const p = r.page;
      r.caption("Arriba eliges el período: quincena o mes");
      await r.click(period(p), { after: 1300 });
      r.caption("Los cerrados ya no se pueden cambiar; los períodos se crean en Configuración");
      await r.point(p.getByRole("option", { name: /cerrado/ }).first(), { ms: 800 });
      await r.sleep(1600);
      await p.keyboard.press("Escape");
      await r.sleep(400);
      r.caption("Busca a una persona por nombre o cédula");
      const name = (await p.locator("tbody tr").nth(1).locator("td").first().innerText()).trim().split(/\s+/)[0];
      await r.type(p.getByPlaceholder("Buscar por nombre o cédula..."), name, { after: 1600 });
      await r.fill(p.getByPlaceholder("Buscar por nombre o cédula..."), "", { after: 600 });
      r.caption("O filtra por categoría: docente, administrativo, obrero…");
      await r.click(p.getByRole("combobox").nth(1), { after: 1300 });
      await r.click(p.getByRole("option", { name: "Docente", exact: true }), { after: 1600 });
      r.caption("Cada fila dice si está sin registrar, en borrador, aprobado o pagado");
      await r.point(p.locator("thead th", { hasText: "Estado" }), { ms: 800 });
      await r.sleep(1600);
    },
  },
  registrar: {
    title: "¿Cómo registro el pago de una persona?",
    subtitle: "Sus asignaciones y deducciones, y el neto a pagar",
    async run(r) {
      const p = r.page;
      const row = rowWith(p, "Sin registrar");
      r.caption("Pulsa «Registrar» en la fila de la persona");
      await r.click(row.getByRole("button", { name: "Registrar", exact: true }), { after: 2000 });
      const d = dialog(p);
      await r.focus(d.getByText("Moneda", { exact: true }).locator("xpath=ancestor::div[2]"), 1.3, 60);
      r.caption("Elige la moneda, revisa la tasa y el método de pago");
      await r.sleep(2000);
      r.camera(null);
      r.caption("Ya salen puestos sus conceptos: revisa los montos o agrega líneas");
      await r.point(d.getByText("Sueldo base (Asignación)"), { ms: 800 });
      await r.point(d.getByRole("button", { name: "Agregar línea" }), { ms: 700 });
      await r.sleep(1400);
      r.caption("Las retenciones y parafiscales se calculan solos");
      await r.point(d.getByText(/\(automática\)/).first(), { ms: 800 });
      await r.sleep(1500);
      r.caption("Revisa el neto a pagar");
      await r.point(d.getByText("Neto a pagar"), { ms: 800 });
      await r.sleep(1300);
      r.caption("Y pulsa «Registrar pago»: queda en borrador");
      await r.point(d.getByRole("button", { name: "Registrar pago" }), { ms: 900 });
      await r.sleep(1800);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 600 });
    },
  },
  datos: {
    title: "¿Cómo copio los datos para hacer la transferencia?",
    subtitle: "Banco, cuenta, titular, cédula y teléfono",
    async run(r) {
      const p = r.page;
      const row = rowWith(p, "Sin registrar");
      await r.focus(row.locator("td").nth(2), 1.45, 60);
      r.caption("En «Método principal» están los datos de su cuenta");
      await r.sleep(1600);
      r.caption("Cada dato tiene su botón para copiarlo");
      await r.point(row.getByTitle("Copiar N° de cuenta"), { ms: 800 });
      await r.sleep(800);
      await r.point(row.getByTitle("Copiar Cédula"), { ms: 700 });
      await r.sleep(800);
      r.caption("Lo pegas en la página de tu banco sin escribirlo a mano");
      await r.sleep(2000);
      r.camera(null);
      await r.sleep(400);
    },
  },
  aprobar: {
    title: "¿Cómo apruebo un pago y lo marco como pagado?",
    subtitle: "Borrador → Aprobado → Pagado",
    async run(r) {
      const p = r.page;
      await november(r);
      const draft = rowWith(p, "Borrador");
      await r.focus(draft.locator("td").nth(3).locator("xpath=.."), 1.25, 40);
      r.caption("Un pago en borrador se revisa y se aprueba con «Aprobar»");
      await r.point(draft.getByRole("button", { name: "Aprobar" }), { ms: 900 });
      await r.sleep(1800);
      r.camera(null);
      const approved = rowWith(p, "Aprobado");
      r.caption("Cuando hagas la transferencia en tu banco, pulsa «Pagar»");
      await r.click(approved.getByRole("button", { name: "Pagar", exact: true }), { after: 1600 });
      const d = dialog(p);
      r.caption("Anota la referencia de la transferencia y confirma");
      await r.focus(d, 1.2, 40);
      await r.sleep(2400);
      r.camera(null);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 700 });
      r.caption("«Pagar» deja constancia en el sistema: no mueve dinero");
      await r.sleep(2000);
    },
  },
  recibo: {
    title: "¿Cómo le envío el recibo de pago?",
    subtitle: "Por correo, cuando el pago está pagado",
    async run(r) {
      const p = r.page;
      await november(r);
      const paid = rowWith(p, "Pagado");
      await r.focus(paid.locator("td").nth(3).locator("xpath=.."), 1.25, 40);
      r.caption("Cuando el pago está «Pagado», aparece el sobre");
      await r.point(paid.getByTitle("Enviar recibo por correo"), { ms: 900 });
      await r.sleep(1600);
      r.caption("Revisa el pago y pulsa el sobre para enviarle el recibo en PDF");
      await r.sleep(2200);
      r.camera(null);
      r.caption("Lo enviado queda en «Correos enviados»");
      await r.sleep(1600);
    },
  },
  corregir: {
    title: "¿Cómo corrijo o anulo un pago?",
    subtitle: "Editar, anular con motivo o eliminar",
    async run(r) {
      const p = r.page;
      await november(r);
      const approved = rowWith(p, "Aprobado");
      await r.focus(approved.locator("td").last(), 1.5, 80);
      r.caption("Con el lápiz corriges los montos del pago");
      await r.point(approved.getByTitle("Editar"), { ms: 800 });
      await r.sleep(1300);
      r.caption("Con este ícono lo anulas, indicando el motivo");
      await r.click(approved.getByTitle("Anular"), { after: 1400 });
      r.camera(null);
      await r.focus(dialog(p), 1.2, 40);
      await r.sleep(2000);
      r.camera(null);
      await r.click(dialog(p).getByRole("button", { name: "Cancelar" }), { after: 700 });
      await r.focus(approved.locator("td").last(), 1.5, 80);
      r.caption("Y con la papelera lo eliminas si lo registraste por error");
      await r.point(approved.getByTitle("Eliminar"), { ms: 800 });
      await r.sleep(1800);
      r.camera(null);
      await r.sleep(400);
    },
  },
  proveedores: {
    title: "¿Cómo le pago a un proveedor?",
    subtitle: "Facturas y honorarios",
    async run(r) {
      const p = r.page;
      r.caption("Pasa a la pestaña «Proveedores y honorarios»");
      await r.click(p.getByRole("tab", { name: /Proveedores/ }), { after: 1800 });
      r.caption("Con «Registrar factura» eliges el proveedor y cargas su factura");
      await r.click(p.getByRole("combobox").filter({ hasText: "Registrar factura" }), { after: 1400 });
      await r.sleep(1200);
      await p.keyboard.press("Escape");
      await r.sleep(400);
      r.caption("Si es nuevo, regístralo con «Nuevo proveedor»");
      await r.point(p.getByRole("button", { name: /Nuevo proveedor/ }), { ms: 800 });
      await r.sleep(1300);
      const row = p.locator("tbody tr").first();
      await r.focus(row, 1.2, 40);
      r.caption("Cada factura muestra el total, lo retenido y el neto a pagar");
      await r.point(row.locator("td").nth(5), { ms: 800 });
      await r.sleep(2000);
      r.camera(null);
      r.caption("Y se aprueba y se paga igual que al personal");
      await r.sleep(1800);
    },
  },
};

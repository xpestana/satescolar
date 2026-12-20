// Guiones de los videos de Estado de Cuenta (/pagos/estado-cuenta), colegio por familia.
export const SCREEN = "Estado de Cuenta";
export const PATH = "/pagos/estado-cuenta";

const search = (p) => p.getByPlaceholder(/Buscar familia o estudiante/);
const yearSelect = (p) => p.getByText("Año escolar", { exact: true }).locator("xpath=following::button[@role='combobox'][1]");
const eyeBtn = (p, i = 0) => p.locator("tbody tr").nth(i).getByRole("button").last();
const sectionCard = (p, title) => p.getByText(title, { exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded')][1]");

/** Abre la primera familia de la lista que tenga pagos registrados. */
async function openFamily(r, { captions = true } = {}) {
  const p = r.page;
  if (captions) r.caption("Pulsa el ojo para ver el estado de cuenta de la familia");
  await r.click(eyeBtn(p, 0), { after: 2200 });
}

export const VIDEOS = {
  buscar: {
    title: "¿Cómo busco un estado de cuenta?",
    subtitle: "Elige el año escolar, busca la familia y ábrela",
    async run(r) {
      const p = r.page;
      r.caption("Elige el año escolar: puedes ver los años anteriores");
      await r.click(yearSelect(p), { after: 1400 });
      await r.point(p.getByRole("option").last(), { ms: 700 });
      await r.sleep(1200);
      await p.keyboard.press("Escape");
      await r.sleep(500);
      const family = (await p.locator("tbody tr").nth(2).locator("td").first().innerText()).split("\n")[0].trim();
      r.caption("Busca por apellido de la familia o nombre del estudiante");
      await r.type(search(p), family.split(/\s+/)[0], { after: 1800 });
      await openFamily(r);
      r.caption("Con «Volver» regresas a la lista");
      await r.point(p.getByRole("button", { name: /Volver/ }), { ms: 700 });
      await r.sleep(1800);
    },
  },
  resumen: {
    title: "¿Qué muestra el estado de cuenta?",
    subtitle: "Cargos, pagado, pendiente y saldo a favor",
    async run(r) {
      const p = r.page;
      await openFamily(r);
      await r.focus(sectionCard(p, "Total Cargos").locator("xpath=.."), 1.25, 40);
      for (const [label, caption] of [
        ["Total Cargos", "«Total Cargos»: todo lo que la familia debe pagar en el año"],
        ["Total Pagado", "«Total Pagado»: lo que ya pagó"],
        ["Saldo Pendiente", "«Saldo Pendiente»: lo que le falta por pagar"],
        ["Saldo a Favor", "«Saldo a Favor»: dinero que le quedó a favor para próximos pagos"],
      ]) {
        r.caption(caption);
        await r.point(sectionCard(p, label), { ms: 750 });
        await r.sleep(1600);
      }
      r.camera(null);
      await r.sleep(500);
    },
  },
  conceptos: {
    title: "¿Cómo veo lo que debe cada estudiante?",
    subtitle: "Saldos por concepto de cada hijo",
    async run(r) {
      const p = r.page;
      await openFamily(r);
      r.caption("En «Saldos por Concepto» cada hijo tiene sus cuotas");
      await r.point(p.getByText("Saldos por Concepto", { exact: true }), { ms: 800 });
      await r.sleep(1000);
      const table = sectionCard(p, "Saldos por Concepto");
      await r.focus(table.locator("tbody tr").nth(1), 1.4, 60);
      r.caption("De cada cuota ves el total, lo pagado y lo pendiente");
      await r.point(table.locator("tbody tr").nth(1).locator("td").nth(3), { ms: 800 });
      await r.sleep(1800);
      r.caption("Y su estado: pagado, parcial, pendiente o exonerado");
      await r.point(table.locator("tbody tr").nth(1).locator("td").nth(4), { ms: 800 });
      await r.sleep(2000);
      r.camera(null);
      await r.sleep(500);
    },
  },
  recibo: {
    title: "¿Cómo descargo un recibo?",
    subtitle: "Desde el historial de pagos de la familia",
    async run(r) {
      const p = r.page;
      await openFamily(r);
      r.caption("Baja hasta el «Historial de Pagos»");
      await r.point(p.getByText("Historial de Pagos", { exact: true }), { ms: 900 });
      await r.sleep(1400);
      const row = sectionCard(p, "Historial de Pagos").locator("tbody tr").first();
      await r.focus(row, 1.35, 60);
      r.caption("Cada fila es un pago: fecha, monto, conceptos y métodos");
      await r.point(row.locator("td").nth(4), { ms: 800 });
      await r.sleep(1800);
      r.caption("Con este botón descargas el recibo en PDF");
      await r.point(row.getByTitle("Descargar recibo PDF"), { ms: 800 });
      await r.sleep(2200);
      r.camera(null);
      await r.sleep(400);
    },
  },
  anular: {
    title: "¿Cómo anulo un pago?",
    subtitle: "Si se registró por error",
    async run(r) {
      const p = r.page;
      await openFamily(r);
      const row = sectionCard(p, "Historial de Pagos").locator("tbody tr", { has: p.getByTitle("Anular pago") }).first();
      r.caption("En el «Historial de Pagos», busca el pago");
      await r.focus(row, 1.35, 60);
      await r.sleep(1200);
      r.caption("Pulsa el botón rojo «Anular pago»");
      await r.click(row.getByTitle("Anular pago"), { after: 1200 });
      r.camera(null);
      r.caption("Escribe el motivo y confirma: las cuotas vuelven a quedar pendientes");
      await r.point(p.getByRole("dialog").getByRole("button", { name: "Anular Pago" }), { ms: 900 });
      await r.sleep(2400);
      await p.keyboard.press("Escape");
      await r.sleep(500);
    },
  },
};

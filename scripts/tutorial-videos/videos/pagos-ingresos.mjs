// Guiones de los videos de Ingresos (/pagos/ingresos): lo cobrado por mes y su detalle.
export const SCREEN = "Ingresos";
export const PATH = "/pagos/ingresos";

const card = (p, label) => p.getByText(label, { exact: true }).first().locator("xpath=ancestor::div[contains(@class,'rounded')][1]");
const monthSelect = (p) => p.getByText("Mes:", { exact: true }).locator("xpath=following::button[@role='combobox'][1]");
const detail = (p) => p.getByText("Detalle de Pagos").locator("xpath=ancestor::div[contains(@class,'rounded')][1]");

export const VIDEOS = {
  resumen: {
    title: "¿Qué muestra Ingresos?",
    subtitle: "Lo cobrado en el año o en un mes, por tipo de cuota",
    async run(r) {
      const p = r.page;
      r.caption("Elige el mes, o deja «Todos los meses» para ver el año");
      await r.click(monthSelect(p), { after: 1300 });
      await r.point(p.getByRole("option").nth(1), { ms: 700 });
      await r.click(p.getByRole("option").nth(1), { after: 1600 });
      await r.focus(card(p, "Total Ingresos").locator("xpath=.."), 1.3, 40);
      r.caption("«Total Ingresos»: todo lo cobrado en ese período");
      await r.point(card(p, "Total Ingresos"), { ms: 800 });
      await r.sleep(1600);
      r.caption("Y separado en mensualidad, inscripción, seguro escolar y otros");
      await r.point(card(p, "Mensualidad"), { ms: 600 });
      await r.point(card(p, "Inscripción"), { ms: 600 });
      await r.point(card(p, "Seguro Escolar"), { ms: 600 });
      await r.point(card(p, "Otros"), { ms: 600 });
      await r.sleep(1200);
      r.camera(null);
      await r.sleep(400);
    },
  },
  detalle: {
    title: "¿Qué hay en el detalle de pagos?",
    subtitle: "Cada pago con su factura y en qué se cobró",
    async run(r) {
      const p = r.page;
      r.caption("En «Detalle de Pagos» cada fila es un pago cobrado");
      await r.point(p.getByText("Detalle de Pagos"), { ms: 800 });
      await r.sleep(1200);
      const row = detail(p).locator("tbody tr").first();
      await r.focus(row, 1.25, 80);
      r.caption("Fecha, RIF y nombre de la factura, N° de factura y control");
      await r.point(row.locator("td").nth(3), { ms: 800 });
      await r.sleep(1800);
      r.caption("El total, la tasa BCV del día y cuánto fue a cada tipo de cuota");
      await r.point(row.locator("td").nth(6), { ms: 800 });
      await r.sleep(2200);
      r.camera(null);
      await r.sleep(400);
    },
  },
  filtros: {
    title: "¿Cómo busco un pago en Ingresos?",
    subtitle: "Filtra por cualquier columna",
    async run(r) {
      const p = r.page;
      const name = (await detail(p).locator("tbody tr").first().locator("td").nth(3).innerText()).trim().split(/\s+/)[0];
      r.caption("Debajo de cada columna hay un filtro");
      await r.focus(p.getByPlaceholder("Nombre...").locator("xpath=ancestor::tr[1]"), 1.3, 60);
      await r.sleep(1200);
      r.caption("Escribe, por ejemplo, el nombre de la factura");
      await r.type(p.getByPlaceholder("Nombre..."), name, { after: 1800 });
      r.camera(null);
      r.caption("Las tarjetas de arriba suman solo lo filtrado");
      await r.point(card(p, "Total Ingresos"), { ms: 800 });
      await r.sleep(2000);
    },
  },
  excel: {
    title: "¿Cómo descargo los ingresos en Excel?",
    subtitle: "Con el mes y los filtros que elegiste",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Descargar Excel»");
      await r.point(p.getByRole("button", { name: /Descargar Excel/ }), { ms: 900 });
      await r.sleep(1600);
      r.caption("Se descarga lo que ves: el mes y los filtros que elegiste");
      await r.sleep(2400);
    },
  },
};

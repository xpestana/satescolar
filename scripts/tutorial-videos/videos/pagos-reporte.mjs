// Guiones de los videos de Reporte de Pagos (/pagos/reporte): todas las facturas del año.
export const SCREEN = "Reporte de Pagos";
export const PATH = "/pagos/reporte";

const card = (p, label) => p.getByText(label, { exact: true }).first().locator("xpath=ancestor::div[contains(@class,'rounded')][1]");
const firstRow = (p) => p.locator("tbody tr", { has: p.getByTitle("Ver detalle") }).first();

export const VIDEOS = {
  resumen: {
    title: "¿Qué muestra el Reporte de Pagos?",
    subtitle: "Todas las facturas del año escolar",
    async run(r) {
      const p = r.page;
      await r.focus(card(p, "Facturas").locator("xpath=.."), 1.25, 40);
      r.caption("Arriba: cuántas facturas y conceptos hay");
      await r.point(card(p, "Facturas"), { ms: 700 });
      await r.point(card(p, "Conceptos"), { ms: 700 });
      await r.sleep(1000);
      r.caption("Lo cobrado, lo descontado y lo exonerado");
      await r.point(p.getByText(/^Cobrado/).first(), { ms: 700 });
      await r.point(p.getByText(/^Descuentos/).first(), { ms: 700 });
      await r.point(p.getByText(/^Exonerado/).first(), { ms: 700 });
      await r.sleep(1200);
      r.camera(null);
      r.caption("Abajo, una fila por factura: pulsa un título para ordenar");
      await r.point(p.locator("thead th").nth(2), { ms: 800 });
      await r.sleep(2000);
    },
  },
  buscar: {
    title: "¿Cómo busco y filtro pagos?",
    subtitle: "Buscador y filtros avanzados",
    async run(r) {
      const p = r.page;
      const who = (await firstRow(p).locator("td").nth(4).innerText()).trim().split(/\s+/)[0];
      r.caption("Busca por factura, control, estudiante, familia, referencia o concepto");
      await r.type(p.getByPlaceholder(/Buscar factura, control/), who, { after: 1800 });
      await r.fill(p.getByPlaceholder(/Buscar factura, control/), "", { after: 600 });
      r.caption("Con «Filtros avanzados» eliges fechas, estado, plan, método y más");
      await r.click(p.getByRole("button", { name: /Filtros avanzados/ }), { after: 1400 });
      await r.focus(p.getByText("Desde", { exact: true }).locator("xpath=ancestor::div[contains(@class,'grid')][1]"), 1.25, 40);
      await r.sleep(2600);
      r.camera(null);
      r.caption("Cuando hay filtros, «Limpiar» los quita todos");
      await r.sleep(1400);
    },
  },
  detalle: {
    title: "¿Cómo veo el detalle de una factura?",
    subtitle: "Cada concepto, descuento y exoneración",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa la flecha de la factura");
      await r.click(firstRow(p).getByTitle("Ver detalle"), { after: 1400 });
      const open = p.locator("tbody tr", { has: p.getByTitle("Ocultar detalle") }).first();
      await r.focus(open.locator("xpath=following-sibling::tr[1]"), 1.3, 60);
      r.caption("Ves cada concepto por estudiante, con su descuento o exoneración");
      await r.sleep(2800);
      r.camera(null);
      await r.sleep(400);
    },
  },
  recibo: {
    title: "¿Cómo descargo o reenvío un recibo?",
    subtitle: "En PDF o de nuevo por correo a la familia",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      await r.focus(row.locator("td").first(), 1.5, 140);
      r.caption("Con este botón descargas el recibo en PDF");
      await r.point(row.getByTitle("Descargar recibo en PDF"), { ms: 800 });
      await r.sleep(1800);
      r.caption("Con el sobre se lo vuelves a enviar por correo a la familia");
      await r.point(row.getByTitle("Enviar recibo por correo a la familia"), { ms: 800 });
      await r.sleep(2000);
      r.camera(null);
      await r.sleep(400);
    },
  },
  imprimir: {
    title: "¿Cómo imprimo la factura?",
    subtitle: "En el formato de factura del colegio",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      await r.focus(row.locator("td").first(), 1.5, 140);
      r.caption("Con la impresora la imprimes en el formato de factura del colegio");
      await r.point(row.getByTitle("Imprimir factura en el formato del colegio"), { ms: 800 });
      await r.sleep(2400);
      r.camera(null);
      await r.sleep(400);
    },
  },
  excel: {
    title: "¿Cómo descargo el reporte en Excel?",
    subtitle: "Con los filtros que elegiste",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Descargar Excel»: sale lo que ves, con los filtros que elegiste");
      await r.point(p.getByRole("button", { name: /Descargar Excel/ }), { ms: 900 });
      await r.sleep(2600);
    },
  },
};

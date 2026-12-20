// Guiones de los videos del Dashboard de Pagos (/pagos): solo muestran qué hay en la pantalla.
export const SCREEN = "Dashboard de Pagos";
export const PATH = "/pagos";

const card = (p, label) => p.getByText(label, { exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded')][1]");

async function tour(r, items) {
  for (const [label, caption] of items) {
    r.caption(caption);
    await r.point(card(r.page, label), { ms: 800 });
    await r.sleep(1700);
  }
}

export const VIDEOS = {
  ingresos: {
    title: "¿Qué muestran las tarjetas de ingresos?",
    subtitle: "Lo cobrado hoy, este mes y en el año",
    async run(r) {
      const p = r.page;
      await r.focus(card(p, "Hoy (fecha de pago)").locator("xpath=.."), 1.25, 40);
      await tour(r, [
        ["Hoy (fecha de pago)", "«Hoy»: pagos cuya fecha de pago es hoy"],
        ["Registrados hoy", "«Registrados hoy»: lo que se cargó hoy en el sistema, de cualquier fecha"],
        ["Este mes", "«Este mes»: lo cobrado en el mes en curso"],
        ["Total recaudado", "«Total recaudado»: todo lo cobrado en el año escolar"],
      ]);
      r.camera(null);
      await r.sleep(600);
    },
  },
  deudas: {
    title: "¿Qué muestran las tarjetas de deuda?",
    subtitle: "Deuda, morosos, saldo a favor, descuentos y exoneraciones",
    async run(r) {
      const p = r.page;
      await r.focus(card(p, "Deuda total").locator("xpath=.."), 1.25, 40);
      await tour(r, [
        ["Deuda total", "«Deuda total»: lo que deben todas las familias"],
        ["Familias morosas", "«Familias morosas»: cuántas tienen cuotas vencidas"],
        ["Créditos disponibles", "«Créditos disponibles»: saldo a favor que tienen las familias"],
        ["Descuentos otorgados", "«Descuentos otorgados»: lo rebajado en las cuotas"],
        ["Cuotas exoneradas", "«Cuotas exoneradas»: lo que no se cobra"],
      ]);
      r.camera(null);
      await r.sleep(600);
    },
  },
  "ultimos-pagos": {
    title: "¿Qué es el resumen del día y los últimos pagos?",
    subtitle: "Lo cobrado hoy por método y los pagos más recientes",
    async run(r) {
      const p = r.page;
      r.caption("«Resumen del Día por Método»: lo cobrado hoy en cada banco o método");
      await r.point(p.getByText("Resumen del Día por Método"), { ms: 800 });
      await r.sleep(2200);
      r.caption("«Últimos Pagos»: los más recientes con su fecha, familia y monto");
      await r.point(p.getByText("Últimos Pagos"), { ms: 800 });
      await r.sleep(1200);
      await r.focus(p.getByText("Últimos Pagos").locator("xpath=ancestor::div[contains(@class,'rounded')][1]"), 1.3, 30);
      await r.sleep(2600);
      r.camera(null);
      await r.sleep(600);
    },
  },
  moneda: {
    title: "¿Cómo veo los montos en dólares?",
    subtitle: "Cambia entre bolívares y dólares",
    async run(r) {
      const p = r.page;
      r.caption("Con este botón ves los montos en dólares");
      await r.click(p.getByLabel("Ver en dólares").first(), { after: 2200 });
      r.caption("Cada pago se convierte con la tasa del día en que se hizo");
      await r.point(card(p, "Total recaudado"), { ms: 800 });
      await r.sleep(2000);
      r.caption("Vuelve a «Bs» para verlos en bolívares");
      await r.click(p.getByLabel("Ver en bolívares").first(), { after: 1800 });
    },
  },
};

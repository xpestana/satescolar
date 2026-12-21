// Guiones de los videos de Config. Nómina (/pagos/nomina/configuracion).
// Nada se guarda: los botones de guardar solo se señalan.
export const SCREEN = "Config. Nómina";
export const PATH = "/pagos/nomina/configuracion";
export const STORAGE = Object.fromEntries(
  ["concepts", "periods", "withholdings-config", "contributions-config"].map((id) => [`payroll-guide-hidden:${id}`, "1"]),
);

const tab = (p, name) => p.locator("main [role=tab]", { hasText: name }).first();

export const VIDEOS = {
  conceptos: {
    title: "¿Cómo creo el sueldo, los bonos y los descuentos?",
    subtitle: "Los conceptos de nómina",
    async run(r) {
      const p = r.page;
      r.caption("Escribe el nombre y elige el tipo: Asignación suma, Deducción resta");
      await r.type(p.getByPlaceholder(/Sueldo base, Bono/), "Bono de transporte");
      await r.point(p.locator("main").getByText("Tipo", { exact: true }).first(), { ms: 800 });
      await r.sleep(1000);
      r.caption("Si suele ser el mismo monto, escríbelo, y pulsa «+»");
      await r.point(p.locator("main").getByText("Monto por defecto", { exact: true }).first(), { ms: 800 });
      await r.sleep(1600);
      r.caption("En «Por defecto» eliges a quién le sale ya puesto: a todos o a una categoría");
      await r.point(p.locator("main thead").getByText("Por defecto"), { ms: 900 });
      await r.sleep(1800);
      r.caption("Marca «Sueldo base» en el salario; el lápiz cambia el texto del recibo");
      await r.point(p.locator("main thead").getByText("Sueldo base"), { ms: 900 });
      await r.sleep(2000);
    },
  },
  periodos: {
    title: "¿Cómo creo la quincena o el mes a pagar?",
    subtitle: "Los períodos de nómina",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Períodos»");
      await r.click(tab(p, "Períodos"), { after: 1500 });
      r.caption("Crea uno por cada nómina: nombre, mensual o quincenal, y sus fechas");
      await r.point(p.locator("main").getByText("Desde", { exact: true }).first(), { ms: 800 });
      await r.point(p.locator("main").getByText("Hasta", { exact: true }).first(), { ms: 800 });
      await r.sleep(1200);
      r.caption("Decide si ese período descuenta ISLR y parafiscales; por ejemplo solo la 2da quincena");
      await r.point(p.getByText("Descontar retenciones y deducciones"), { ms: 900 });
      await r.sleep(2200);
      r.caption("Al registrar los pagos eliges el período; los cerrados ya no se cambian");
      await r.point(p.locator("main tbody").getByText("Cerrado").first(), { ms: 900 });
      await r.sleep(2000);
    },
  },
  retenciones: {
    title: "¿Cómo configuro las retenciones de IVA e ISLR?",
    subtitle: "Revísalo con el contador",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Retenciones». Los valores iniciales los debe revisar el contador");
      await r.click(tab(p, "Retenciones"), { after: 1800 });
      await r.point(p.getByRole("button", { name: /Marcar como validada/ }), { ms: 900 });
      await r.sleep(1600);
      r.caption("Enciende solo lo que le aplica al colegio: IVA e ISLR van por separado");
      await r.point(p.getByText("Retener IVA", { exact: true }), { ms: 800 });
      await r.point(p.getByText("Retener ISLR", { exact: true }), { ms: 800 });
      await r.sleep(1200);
      r.caption("Si cambia la unidad tributaria, escribe el valor, la fecha y «Guardar nueva versión»");
      await r.point(p.getByText("Unidad tributaria (Bs)"), { ms: 800 });
      await r.point(p.getByRole("button", { name: "Guardar nueva versión" }).first(), { ms: 900 });
      await r.sleep(2000);
      r.caption("En la tabla de ISLR haz clic en un porcentaje para cambiarlo");
      await r.point(p.getByText("Tabla de retención de ISLR"), { ms: 900 });
      await r.sleep(2000);
    },
  },
  parafiscales: {
    title: "¿Cómo activo el IVSS, el paro forzoso y el FAOV?",
    subtitle: "Los parafiscales",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Parafiscales» y revisa los valores con el contador");
      await r.click(tab(p, "Parafiscales"), { after: 1800 });
      await r.point(p.getByText("Salario mínimo mensual (Bs)"), { ms: 800 });
      await r.sleep(1200);
      r.caption("Cada aporte tiene su porcentaje, su tope y su forma de cálculo");
      await r.point(p.getByText("IVSS", { exact: true }).first(), { ms: 800 });
      await r.point(p.getByText("% del trabajador").first(), { ms: 800 });
      await r.sleep(1400);
      r.caption("Márcalos como validados y enciende «Descontar parafiscales»");
      await r.point(p.getByRole("button", { name: /Marcar como validados/ }), { ms: 900 });
      await r.point(p.getByText("Descontar parafiscales en los sueldos"), { ms: 900 });
      await r.sleep(2000);
      r.caption("Se descuentan solos en los sueldos de los períodos que descuentan");
      await r.sleep(1800);
    },
  },
};

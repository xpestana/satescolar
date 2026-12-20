export const SCREEN = "Registro de Pagos";
export const PATH = "/pagos/registro";
// Guiones de los videos de Registro de Pagos (/pagos/registro), colegio por familia.
// MODE=student graba la versión para colegios que cobran por estudiante.
export const MODE = process.env.MODE === "student" ? "student" : "family";
const FAM = MODE === "family";
const dlg = (p) => p.getByRole("dialog");
// Filas con saldo pendiente (en rojo): las que tienen cuotas para mostrar.
const owingRows = (p) => p.locator("tbody tr", { has: p.locator(".text-destructive") });
const payBtn = (p, i = 0) =>
  (FAM ? p : owingRows(p)).getByRole("button", { name: FAM ? "Pago" : "Pagar", exact: true }).nth(i);

// Por estudiante: un alumno del demo con saldo pendiente y pagos anteriores (apellido real en dev;
// en pantalla y en lo que se escribe sale el inventado).
const STUDENT_SURNAME = "Guillén";
async function findStudent(r) {
  r.caption("Busca al estudiante por nombre o cédula");
  await r.type(r.page.getByPlaceholder(/Buscar por nombre o cédula/), r.anon.fakeName(STUDENT_SURNAME), { after: 1800 });
}

async function openPayment(r, { row = 1, invoice = "000245", captions = true } = {}) {
  const p = r.page;
  if (!FAM) {
    await findStudent(r);
    row = 0;
  }
  if (captions) r.caption(FAM ? "Pulsa «Pago» en la familia" : "Pulsa «Pagar» en el estudiante");
  await r.click(payBtn(p, row), { after: 1200 });
  if (captions) r.caption("Escribe el N° de factura");
  await r.type(dlg(p).getByPlaceholder("Obligatorio"), invoice);
  if (captions) r.caption("Revisa los datos de factura y confírmalos");
  await r.click(dlg(p).getByRole("button", { name: "Confirmar datos de factura" }), { after: 1000 });
}
const conceptRow = (p, i = 0) => dlg(p).locator("tr", { has: p.getByRole("button", { name: "Descuento" }) }).nth(i);

export const VIDEOS = {
  "registrar-pago": {
    title: "¿Cómo registro un pago?",
    subtitle: FAM ? "Busca la familia, marca las cuotas y guarda" : "Busca al estudiante, marca las cuotas y guarda",
    async run(r) {
      const p = r.page;
      if (FAM) {
        const family = (await p.locator("tbody tr").nth(1).locator("td").first().innerText()).split("\n")[0].trim();
        r.caption("Busca la familia por apellido o cédula");
        await r.type(p.getByPlaceholder(/Buscar por apellidos/), family.split(/\s+/)[0], { after: 1800 });
      }
      await openPayment(r, { row: 0 });
      r.caption("Marca las cuotas que va a pagar");
      await r.focus(conceptRow(p, 0), 1.35, 60);
      await r.click(conceptRow(p, 0).getByRole("checkbox"), { after: 500 });
      await r.click(conceptRow(p, 1).getByRole("checkbox"), { after: 700 });
      r.camera(null);
      r.caption("Elige el método de pago y el monto recibido");
      const pay = dlg(p).locator("div", { hasText: /^Pago #1/ }).last();
      await r.click(dlg(p).getByText("Formas de Pago").locator("xpath=following::button[@role='combobox'][1]"), { after: 700 });
      await r.click(p.getByRole("option").first(), { after: 700 });
      const total = (await dlg(p).getByText(/^Total: /).innerText()).replace(/[^\d,]/g, "").replace(",", ".");
      await r.fill(dlg(p).getByText("Monto (VES)").locator("xpath=following::input[1]"), total, { after: 900 });
      void pay;
      r.caption("Pulsa «Registrar Pago»: el recibo le llega por correo a la familia");
      await r.point(dlg(p).getByRole("button", { name: "Registrar Pago" }), { ms: 900 });
      await r.sleep(2200);
    },
  },
  abono: {
    title: "¿Cómo hago un abono?",
    subtitle: "Cobra solo una parte de la cuota",
    async run(r) {
      const p = r.page;
      await openPayment(r, { row: 1, invoice: "000246" });
      r.caption("Marca la cuota que va a abonar");
      await r.focus(conceptRow(p, 0), 1.35, 60);
      await r.click(conceptRow(p, 0).getByRole("checkbox"), { after: 700 });
      r.camera(null);
      r.caption("Elige el método y escribe lo que entregó la familia");
      await r.click(dlg(p).getByText("Formas de Pago").locator("xpath=following::button[@role='combobox'][1]"), { after: 700 });
      await r.click(p.getByRole("option").first(), { after: 700 });
      const full = parseFloat(await conceptRow(p, 0).locator('input[type="number"]').inputValue());
      await r.fill(dlg(p).getByText("Monto (VES)").locator("xpath=following::input[1]"), String(Math.floor(full * 0.6)), { after: 1000 });
      r.caption("Como no alcanza, pulsa «Registrar como abono»");
      await r.click(dlg(p).getByRole("button", { name: "Registrar como abono" }), { after: 1500 });
      r.caption("La cuota queda con ese abono y lo que falta sigue pendiente");
      await r.point(dlg(p).getByText("Diferencia:"), { ms: 900 });
      await r.sleep(1800);
      r.caption("Pulsa «Registrar Pago» para guardarlo");
      await r.point(dlg(p).getByRole("button", { name: "Registrar Pago" }), { ms: 900 });
      await r.sleep(2000);
    },
  },
  descuento: {
    title: "¿Cómo hago un descuento?",
    subtitle: "Rebaja una cuota con su motivo",
    async run(r) {
      const p = r.page;
      await openPayment(r, { row: 1, invoice: "000247" });
      r.caption("En la cuota, pulsa «Descuento»");
      await r.focus(conceptRow(p, 0), 1.35, 60);
      await r.click(conceptRow(p, 0).getByRole("button", { name: "Descuento" }), { after: 900 });
      r.caption("Elige monto fijo o porcentaje y escribe cuánto");
      await r.type(p.getByPlaceholder("15"), "5", { after: 700 });
      r.caption("Escribe el motivo: sale en el recibo");
      await r.type(p.getByPlaceholder(/ingresó a mitad de mes/), "Ingresó a mitad de mes", { after: 600 });
      r.caption("Pulsa «Aplicar»: el descuento cubre esa parte de la cuota");
      await r.click(p.getByRole("button", { name: "Aplicar" }), { after: 1800 });
      r.camera(null);
      await r.sleep(800);
    },
  },
  exonerar: {
    title: "¿Cómo exonero una cuota?",
    subtitle: "La familia no la paga y queda registrado el motivo",
    async run(r) {
      const p = r.page;
      await openPayment(r, { row: 1, invoice: "000248" });
      r.caption("En la cuota, pulsa «Exonerar»");
      await r.focus(conceptRow(p, 1), 1.35, 60);
      await r.click(conceptRow(p, 1).getByRole("button", { name: "Exonerar" }), { after: 900 });
      r.camera(null);
      r.caption("Escribe el motivo de la exoneración");
      await r.type(p.getByPlaceholder(/hijo de personal docente/), "Hijo de personal docente", { after: 600 });
      r.caption("Pulsa «Exonerar cuota»");
      await r.click(p.getByRole("button", { name: "Exonerar cuota" }), { after: 1500 });
      r.caption("Se aplica al guardar. Si solo exoneras, el botón dice «Exonerar cuotas»");
      await r.point(dlg(p).getByRole("button", { name: /Exonerar cuotas|Registrar Pago/ }), { ms: 900 });
      await r.sleep(2400);
    },
  },
  historial: {
    title: "¿Cómo veo el historial de pagos?",
    subtitle: FAM ? "Todos los pagos de la familia en un lugar" : "Todos los pagos del estudiante en un lugar",
    async run(r) {
      const p = r.page;
      if (!FAM) await findStudent(r);
      r.caption(FAM ? "Pulsa el reloj al lado de «Pago»" : "Pulsa el reloj al lado de «Plan»");
      await r.click(p.getByTitle(FAM ? "Historial de pagos de la familia" : "Historial de pagos", { exact: true }).nth(FAM ? 1 : 0), { after: 1600 });
      r.caption("Aquí ves cada pago: fecha, factura, cuotas y monto");
      await r.focus(dlg(p), 1.15, 0);
      await r.sleep(2500);
      r.caption("Pulsa la flecha para ver el detalle del pago");
      await r.click(dlg(p).locator("tbody tr").first().getByRole("button").first(), { after: 2200 });
      r.caption("Con el lápiz puedes corregir un pago");
      await r.point(dlg(p).getByTitle("Editar pago").first(), { ms: 800 });
      await r.sleep(2000);
      r.camera(null);
    },
  },
  plan: {
    title: "¿Cómo asigno o cambio el plan?",
    subtitle: "Cada estudiante paga según su plan",
    async run(r) {
      const p = r.page;
      r.caption(FAM ? "Pulsa la etiqueta del plan del estudiante (o «Sin plan»)" : "Pulsa «Plan» (o «Asignar» si aún no tiene)");
      const btn = FAM ? p.getByTitle(/plan de pago/).first() : p.getByRole("button", { name: "Plan", exact: true }).first();
      await r.focus(btn, 1.4, 160);
      await r.click(btn, { after: 1200 });
      r.camera(null);
      r.caption("Elige el plan de este año escolar");
      await r.click(dlg(p).getByRole("combobox"), { after: 800 });
      await r.point(p.getByRole("option").first(), { ms: 700 });
      await r.sleep(900);
      await p.keyboard.press("Escape");
      await r.sleep(400);
      r.caption("Guarda: los pagos ya registrados se conservan");
      await r.point(dlg(p).getByRole("button", { name: /Guardar cambio|Asignar/ }), { ms: 800 });
      await r.sleep(2200);
    },
  },
  "crear-plan": {
    path: "/pagos/configuracion",
    screen: "Configuración de Pagos",
    title: "¿Cómo creo un plan o una cuota?",
    subtitle: "Los planes y sus cuotas se arman en Configuración de Pagos",
    async run(r) {
      const p = r.page;
      r.caption("Las cuotas son los «Conceptos»: mensualidad, inscripción…");
      await r.point(p.getByRole("tab", { name: "Conceptos" }), { ms: 800 });
      await r.sleep(1600);
      r.caption("Abre la pestaña «Planes»");
      await r.click(p.getByRole("tab", { name: "Planes" }), { after: 1200 });
      r.caption("Con «Nuevo Plan» creas un plan para el año elegido");
      await r.point(p.getByRole("button", { name: "Nuevo Plan" }), { ms: 800 });
      await r.sleep(1800);
      r.caption("Con el ícono de enlace agregas las cuotas y sus montos");
      await r.click(p.getByTitle("Conceptos y montos").first(), { after: 2400 });
      await r.sleep(800);
    },
  },
  reportes: {
    title: "¿Qué son los reportes de representantes?",
    subtitle: "Pagos que las familias reportan desde su portal",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Reportes de Representantes»");
      await r.click(p.getByRole("tab", { name: /Reportes de Representantes/ }), { after: 1500 });
      r.caption("Revisa el comprobante, el monto y la referencia");
      const card = p.getByRole("button", { name: "Ver capture" }).first();
      await r.point(card, { ms: 800 });
      await r.sleep(1800);
      r.caption("Confirma si el pago llegó, o recházalo con un motivo");
      await r.point(p.getByRole("button", { name: /Confirmar/ }).first(), { ms: 700 });
      await r.sleep(1200);
      await r.point(p.getByRole("button", { name: /Rechazar/ }).first(), { ms: 600 });
      await r.sleep(1800);
    },
  },
  tasa: {
    captionTop: true,
    title: "¿Cómo ajusto la tasa del día?",
    subtitle: "Para pagos hechos en otra fecha",
    async run(r) {
      const p = r.page;
      r.caption("Aquí ves la tasa BCV que usa el sistema");
      await r.focus(p.getByText("Tasas de Cambio"), 1.5, 140);
      await r.point(p.getByText("Tasas de Cambio"), { ms: 800 });
      await r.sleep(1600);
      r.caption("Haz clic en la tasa para ajustarla (solo para ti, por 3 horas)");
      await r.point(p.getByTitle(/Click para ajustar/).first(), { ms: 700 });
      await r.sleep(2000);
      r.caption("Para volver a la del BCV, usa «Actualizar hoy»");
      await r.point(p.getByTitle(/Traer la tasa BCV/).first(), { ms: 700 });
      await r.sleep(2000);
      r.camera(null);
    },
  },
};

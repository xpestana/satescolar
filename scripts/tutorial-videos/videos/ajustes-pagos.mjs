// Guiones de los videos de Config. Pagos (/pagos/configuracion).
// Nada se guarda: los formularios se cierran con Escape o «Cancelar».
export const SCREEN = "Config. Pagos";
export const PATH = "/pagos/configuracion";

const tab = (p, name) => p.locator("main [role=tab]", { hasText: name }).first();
const dialog = (p) => p.getByRole("dialog").last();
const close = async (r) => { await r.page.keyboard.press("Escape"); await r.sleep(700); };

export const VIDEOS = {
  conceptos: {
    title: "¿Cómo creo o cambio una cuota?",
    subtitle: "Los conceptos de pago",
    async run(r) {
      const p = r.page;
      r.caption("Cada cosa que cobras es un concepto: inscripción, mensualidades, seguro…");
      await r.focus(p.locator("main table").first(), 1.2, 40);
      await r.sleep(1800);
      r.camera(null);
      r.caption("Pulsa «Nuevo Concepto»");
      await r.click(p.getByRole("button", { name: "Nuevo Concepto" }), { after: 1400 });
      const d = dialog(p);
      r.caption("Ponle nombre, tipo, moneda y monto");
      await r.type(d.locator("input").first(), "Mensualidad Agosto");
      await r.point(d.getByText("Tipo", { exact: true }), { ms: 700 });
      await r.point(d.getByText("Moneda", { exact: true }), { ms: 700 });
      await r.sleep(1000);
      r.caption("Y pulsa «Guardar»");
      await r.point(d.getByRole("button", { name: "Guardar" }), { ms: 800 });
      await r.sleep(1200);
      await close(r);
      r.caption("Con el lápiz cambias el monto: se actualizan las cuotas aún sin pagar");
      await r.point(p.getByRole("button", { name: "Editar concepto" }).first(), { ms: 900 });
      await r.sleep(2200);
    },
  },
  anio: {
    title: "¿Cómo preparo las cuotas del año nuevo?",
    subtitle: "Copiar de otro año",
    async run(r) {
      const p = r.page;
      r.caption("Los conceptos y planes son de cada año escolar. Elige el año aquí");
      await r.point(p.getByRole("combobox").first(), { ms: 900 });
      await r.sleep(1600);
      r.caption("Para no crearlos de nuevo, pulsa «Copiar de otro año»");
      await r.click(p.getByRole("button", { name: "Copiar de otro año" }), { after: 1400 });
      const d = dialog(p);
      r.caption("Elige de qué año copiar; luego cambias los montos sin afectar el otro año");
      await r.point(d.getByRole("combobox").first(), { ms: 900 });
      await r.sleep(2200);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 700 });
    },
  },
  planes: {
    title: "¿Cómo armo un plan de pago?",
    subtitle: "Por ejemplo, el plan regular o de hermanos",
    async run(r) {
      const p = r.page;
      r.caption("Un plan agrupa los conceptos que paga cada estudiante. Abre «Planes»");
      await r.click(tab(p, "Planes"), { after: 1500 });
      await r.point(p.locator("main tbody tr").first(), { ms: 800 });
      await r.sleep(1200);
      r.caption("Pulsa «Nuevo Plan», ponle nombre y guárdalo");
      await r.click(p.getByRole("button", { name: "Nuevo Plan" }), { after: 1400 });
      await r.point(dialog(p).getByRole("button", { name: "Guardar" }), { ms: 800 });
      await r.sleep(1200);
      await close(r);
      r.caption("Luego, en la fila del plan, eliges sus conceptos y descuentos");
      await r.point(p.locator("main tbody tr").first().locator("button").first(), { ms: 900 });
      await r.sleep(2200);
    },
  },
  metodos: {
    title: "¿Cómo pongo las cuentas donde me pagan?",
    subtitle: "Transferencia, pago móvil, Zelle o efectivo",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Métodos de Pago»: son las formas de pago que acepta el colegio");
      await r.click(tab(p, "Métodos de Pago"), { after: 1500 });
      await r.sleep(1000);
      r.caption("Pulsa «Agregar Método»");
      await r.click(p.getByRole("button", { name: "Agregar Método" }), { after: 1400 });
      const d = dialog(p);
      r.caption("Elige el tipo y llena los datos: banco, cuenta, titular y cédula o RIF");
      await r.point(d.getByText("Tipo de Método *"), { ms: 800 });
      await r.point(d.getByText(/Número de Cuenta/), { ms: 800 });
      await r.sleep(1400);
      r.caption("Al registrar un pago eliges a cuál de estas cuentas llegó");
      await r.point(d.getByRole("button", { name: "Guardar" }), { ms: 800 });
      await r.sleep(1600);
      await close(r);
    },
  },
  modo: {
    title: "¿Cobro por estudiante o por familia?",
    subtitle: "El modo de facturación",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Configuraciones»");
      await r.click(tab(p, "Configuraciones"), { after: 1500 });
      r.caption("«Por estudiante»: cada pago se registra para un estudiante");
      await r.point(p.getByText("Por estudiante", { exact: true }), { ms: 900 });
      await r.sleep(1600);
      r.caption("«Por familia»: una sola factura cubre las cuotas de todos sus hijos");
      await r.point(p.getByText("Por familia", { exact: true }), { ms: 900 });
      await r.sleep(1800);
      r.caption("Elige uno y pulsa «Guardar»");
      await r.point(p.getByRole("button", { name: "Guardar" }), { ms: 800 });
      await r.sleep(1400);
    },
  },
};

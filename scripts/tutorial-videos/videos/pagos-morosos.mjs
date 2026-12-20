// Guiones de los videos de Morosos (/pagos/morosos) y de dónde se configura cuándo una cuota vence.
export const SCREEN = "Morosos";
export const PATH = "/pagos/morosos";

const firstFamily = (p) => p.locator("tbody tr").first();

export const VIDEOS = {
  lista: {
    title: "¿Qué veo en Morosos?",
    subtitle: "Las familias con cuotas vencidas sin pagar",
    async run(r) {
      const p = r.page;
      r.caption("Aquí salen las familias con cuotas vencidas sin pagar");
      await r.point(p.getByText(/familia\(s\) · Deuda total/), { ms: 900 });
      await r.sleep(2000);
      r.caption("De cada familia ves los hijos que deben y su deuda total");
      await r.focus(firstFamily(p), 1.3, 60);
      await r.point(firstFamily(p).locator("td").nth(3), { ms: 800 });
      await r.sleep(2000);
      r.camera(null);
      r.caption("Puedes buscar por apellido o cambiar de año escolar");
      await r.point(p.getByPlaceholder(/Buscar por apellidos/), { ms: 800 });
      await r.sleep(1800);
    },
  },
  detalle: {
    title: "¿Cómo veo qué cuotas debe?",
    subtitle: "Abre la familia para ver el detalle por hijo",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa la flecha para abrir la familia");
      await r.click(firstFamily(p).getByRole("button").first(), { after: 1400 });
      const detail = p.locator("tbody tr").nth(1);
      await r.focus(detail, 1.3, 40);
      r.caption("Cada hijo con su grado, su deuda y las cuotas que debe");
      await r.point(detail.locator(".rounded-md").first(), { ms: 900 });
      await r.sleep(2600);
      r.camera(null);
      await r.sleep(500);
    },
  },
  vencimiento: {
    path: "/pagos/configuracion",
    screen: "Configuración de Pagos",
    title: "¿Cuándo vence cada cuota?",
    subtitle: "El vencimiento se pone en cada cuota del plan",
    async run(r) {
      const p = r.page;
      r.caption("En Configuración de Pagos, abre «Planes»");
      await r.click(p.getByRole("tab", { name: "Planes" }), { after: 1200 });
      r.caption("Abre las cuotas del plan con el ícono de enlace");
      await r.click(p.getByTitle("Conceptos y montos").first(), { after: 2000 });
      const dlg = p.getByRole("dialog");
      r.caption("«Mes venc.» y «Día venc.»: desde cuándo esa cuota cuenta como vencida");
      await r.point(dlg.getByText("Día venc.", { exact: true }), { ms: 900 });
      await r.sleep(1200);
      await r.focus(dlg.locator("tbody tr").first(), 1.3, 60);
      await r.sleep(2400);
      r.camera(null);
      await r.sleep(400);
    },
  },
  "dia-corte": {
    path: "/pagos/morosidad",
    screen: "Config. Morosidad",
    title: "¿Qué es el día de corte y los recordatorios?",
    subtitle: "La configuración general de la morosidad",
    async run(r) {
      const p = r.page;
      r.caption("«Día de Corte»: pasado ese día, la cuota vencida sin pagar la vuelve morosa");
      await r.focus(p.getByText("Día de Corte", { exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded')][1]"), 1.3, 40);
      await r.point(p.getByText(/A partir del día del mes/), { ms: 900 });
      await r.sleep(2400);
      r.camera(null);
      r.caption("Elige si se envían recordatorios por correo y cada cuánto");
      await r.point(p.getByText("Frecuencia de Recordatorios", { exact: true }), { ms: 900 });
      await r.sleep(2200);
      r.caption("Pulsa «Guardar Configuración» al terminar");
      await r.point(p.getByRole("button", { name: /Guardar Configuración/ }), { ms: 800 });
      await r.sleep(1800);
    },
  },
};

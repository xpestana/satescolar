// Guiones de los videos de Config. Morosidad (/pagos/morosidad).
// Nada se guarda: «Guardar Configuración» solo se señala.
export const SCREEN = "Config. Morosidad";
export const PATH = "/pagos/morosidad";

export const VIDEOS = {
  corte: {
    title: "¿Desde qué día una familia queda morosa?",
    subtitle: "El día de corte",
    async run(r) {
      const p = r.page;
      r.caption("Escribe el día del mes a partir del cual se cuenta como moroso");
      await r.focus(p.getByText("Día de Corte", { exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded')][1]"), 1.4, 60);
      await r.point(p.locator("main input").first(), { ms: 900 });
      await r.sleep(1600);
      r.caption("Si una cuota vencida sigue sin pagar después de ese día, sale en Morosos");
      await r.sleep(2400);
      r.camera(null);
    },
  },
  recordatorios: {
    title: "¿Cómo envío recordatorios de pago automáticos?",
    subtitle: "Diario, ciertos días de la semana o del mes",
    async run(r) {
      const p = r.page;
      r.caption("Elige cada cuánto se envía el aviso de morosidad por correo");
      await r.point(p.getByText("Frecuencia de Recordatorios"), { ms: 800 });
      await r.sleep(1000);
      r.caption("Por ejemplo, solo ciertos días de la semana");
      await r.click(p.getByText("Días específicos de la semana", { exact: true }), { after: 1000 });
      await r.point(p.getByText("Lunes").first(), { ms: 700 });
      await r.point(p.getByText("Jueves").first(), { ms: 700 });
      await r.sleep(1200);
      r.caption("Y pulsa «Guardar Configuración». Con «Nunca» no se envía nada");
      await r.point(p.getByRole("button", { name: "Guardar Configuración" }), { ms: 900 });
      await r.sleep(1600);
      r.caption("El texto del aviso se cambia en Templates de Correo");
      await r.sleep(2000);
    },
  },
};

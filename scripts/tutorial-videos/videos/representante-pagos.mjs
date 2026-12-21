// Guiones de Mis Pagos del representante (/representative/pagos).
// Los métodos de pago y los reportes se muestran con datos ficticios; «Reportar pago» solo se señala.
import { EMAIL, FAKE_METHODS, mockTable, fakeWrites } from "./representante-common.mjs";
export { EMAIL };
export const SCREEN = "Mis Pagos";
export const PATH = "/representative/pagos";

const REPORTS = [
  { id: "00000000-0000-4000-8000-0000000000b1", payment_date: "2026-12-15", student_id: "efd47c8a-321f-40cb-93a2-8a8d80d1ea4f", concept_name: "Mensualidad Diciembre", amount_reported: 65, currency_reported: "USD", reference_code: "00123456", status: "pending", created_at: "2026-12-15T14:00:00Z" },
  { id: "00000000-0000-4000-8000-0000000000b2", payment_date: "2026-11-14", student_id: "efd47c8a-321f-40cb-93a2-8a8d80d1ea4f", concept_name: "Mensualidad Noviembre", amount_reported: 65, currency_reported: "USD", reference_code: "00098765", status: "confirmed", created_at: "2026-11-14T14:00:00Z" },
];
export async function prepare(context) {
  await mockTable(context, "school_payment_methods", FAKE_METHODS);
  await mockTable(context, "payment_reports", REPORTS);
  await fakeWrites(["payment_reports"])(context);
}

export const VIDEOS = {
  cuotas: {
    title: "¿Cómo sé cuánto debo?",
    subtitle: "Mis cuotas",
    async run(r) {
      const p = r.page;
      r.caption("Arriba te avisa si tienes cuotas vencidas");
      await r.focus(p.getByText(/vencida\(s\)/).first(), 1.2, 200);
      await r.sleep(1800);
      r.camera(null);
      r.caption("En «Mis cuotas» ves cada cuota por estudiante, con su saldo");
      await r.point(p.locator("main thead th").nth(1), { ms: 900 });
      await r.sleep(1500);
      r.caption("Al lado, cuánto es en bolívares con la tasa del día");
      await r.point(p.locator("main thead th").nth(2), { ms: 900 });
      await r.sleep(1600);
      r.caption("Y el estado: pendiente o vencida");
      await r.point(p.locator("main thead th").nth(3), { ms: 900 });
      await r.sleep(1600);
    },
  },
  metodos: {
    title: "¿A dónde pago?",
    subtitle: "Métodos de pago del colegio",
    async run(r) {
      const p = r.page;
      r.caption("En «Métodos de pago del colegio» están las cuentas para pagar");
      await r.click(p.getByRole("tab", { name: /Métodos de pago/ }), { after: 1400 });
      await r.focus(p.locator("main [role=tabpanel][data-state=active]"), 1.15, 30);
      await r.sleep(2800);
      r.camera(null);
      r.caption("Usa los datos de banco, pago móvil o Zelle que publica el colegio");
      await r.sleep(2000);
    },
  },
  reportar: {
    title: "¿Cómo reporto un pago?",
    subtitle: "Reportar pago",
    async run(r) {
      const p = r.page;
      r.caption("Después de pagar, pulsa «Reportar pago» en la cuota");
      await r.click(p.getByRole("button", { name: "Reportar pago" }).first(), { after: 1600 });
      const d = p.getByRole("dialog");
      r.caption("Arriba ves la cuota y su saldo con la tasa del día");
      await r.sleep(1800);
      r.caption("Llena la moneda, el monto, la fecha y a qué cuenta del colegio enviaste el dinero");
      await d.locator("input").first().scrollIntoViewIfNeeded().catch(() => {});
      await r.focus(d.getByText(/Datos del pago/), 1.1, 260);
      await r.sleep(2400);
      r.camera(null);
      r.caption("Agrega la referencia y el capture del comprobante, que es obligatorio");
      const cap = d.getByText(/Capture \/ comprobante/);
      await cap.scrollIntoViewIfNeeded();
      await r.point(cap, { ms: 900 });
      await r.sleep(1800);
      r.caption("Pulsa «Reportar pago». El colegio lo revisa y lo confirma");
      await r.point(d.getByRole("button", { name: "Reportar pago" }), { ms: 1000 });
      await r.sleep(2000);
    },
  },
  reportes: {
    title: "¿Cómo sé si confirmaron mi pago?",
    subtitle: "Mis reportes",
    async run(r) {
      const p = r.page;
      r.caption("En «Mis reportes» ves los pagos que has reportado");
      await r.click(p.getByRole("tab", { name: /Mis reportes/ }), { after: 1400 });
      await r.focus(p.locator("main table").first(), 1.15, 30);
      await r.sleep(1600);
      r.caption("«Pendiente» mientras el colegio lo revisa; «Confirmado» cuando ya lo aprobó");
      await r.sleep(2600);
      r.camera(null);
      r.caption("Si sale «Rechazado», revisa los datos o consulta con el colegio");
      await r.sleep(2000);
    },
  },
};

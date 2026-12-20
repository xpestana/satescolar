// Guiones de los videos del Dashboard de Nómina (/pagos/nomina).
import { NOMINA_STORAGE, card } from "./nomina-storage.mjs";

export const SCREEN = "Nómina";
export const PATH = "/pagos/nomina";
export const STORAGE = NOMINA_STORAGE;

const period = (p) => p.getByRole("combobox").first();

export const VIDEOS = {
  pasos: {
    title: "¿Por dónde empiezo con Nómina?",
    subtitle: "El orden para pagar al personal y a los proveedores",
    storage: { "payroll-guide-hidden:overview": "0" },
    async run(r) {
      const p = r.page;
      const guide = p.getByText("¿Cómo trabajar con Nómina?").locator("xpath=ancestor::div[contains(@class,'rounded')][1]");
      await r.focus(guide, 1.35, 30);
      r.caption("Aquí tienes los pasos, en orden");
      await r.sleep(1600);
      r.caption("1. En Configuración creas los conceptos y el período a pagar");
      await r.point(guide.getByText("Configuración:", { exact: false }).first(), { ms: 700 });
      await r.sleep(1500);
      r.caption("2. En Beneficiarios registras al personal y a los proveedores");
      await r.point(guide.getByText("Beneficiarios:", { exact: false }).first(), { ms: 700 });
      await r.sleep(1500);
      r.caption("3. En Registro pagas: registras, apruebas y marcas pagado");
      await r.point(guide.getByText("Registro:", { exact: false }).first(), { ms: 700 });
      await r.sleep(1500);
      r.caption("4. En Retenciones llevas los comprobantes y la declaración");
      await r.point(guide.getByText("Retenciones:", { exact: false }).first(), { ms: 700 });
      await r.sleep(1500);
      r.camera(null);
      r.caption("Estos botones te llevan directo a cada parte");
      await r.point(p.locator("main").getByRole("link", { name: "Configuración", exact: true }), { ms: 700 });
      await r.point(p.locator("main").getByRole("link", { name: "Beneficiarios", exact: true }), { ms: 700 });
      await r.point(p.locator("main").getByRole("link", { name: "Registrar", exact: true }), { ms: 700 });
      await r.sleep(1400);
    },
  },
  resumen: {
    title: "¿Qué muestra el dashboard de nómina?",
    subtitle: "Lo pagado, lo pendiente y por categoría",
    async run(r) {
      const p = r.page;
      r.caption("Elige un período, o deja «Todos los períodos»");
      await r.click(period(p), { after: 1200 });
      await r.point(p.getByRole("option", { name: "2da quincena noviembre 2026" }), { ms: 700 });
      await r.click(p.getByRole("option", { name: "2da quincena noviembre 2026" }), { after: 1600 });
      await r.focus(card(p, "Total pagado (VES)").locator("xpath=.."), 1.3, 40);
      r.caption("Lo pagado y cuántos pagos se hicieron");
      await r.point(card(p, "Total pagado (VES)"), { ms: 700 });
      await r.point(card(p, "Pagos realizados"), { ms: 700 });
      await r.sleep(900);
      r.caption("Los que faltan por pagar (borrador o aprobado) y el personal activo");
      await r.point(card(p, "Pendientes (borrador/aprobado)"), { ms: 700 });
      await r.point(card(p, "Beneficiarios activos"), { ms: 700 });
      await r.sleep(1200);
      r.camera(null);
      r.caption("Abajo, lo pagado por categoría: docente, administrativo, obrero, proveedor…");
      await r.point(p.getByText("Total pagado por categoría (VES)"), { ms: 800 });
      await r.point(card(p, "Docente"), { ms: 600 });
      await r.point(card(p, "Proveedor"), { ms: 600 });
      await r.sleep(1600);
    },
  },
  moneda: {
    title: "¿Cómo veo la nómina en dólares?",
    subtitle: "Cambia entre bolívares y dólares",
    async run(r) {
      const p = r.page;
      r.caption("Arriba a la derecha eliges la moneda");
      await r.point(p.getByLabel("Ver en dólares"), { ms: 800 });
      await r.click(p.getByLabel("Ver en dólares"), { after: 1600 });
      r.caption("Los montos pasan a dólares");
      await r.point(card(p, "Total pagado (USD)"), { ms: 800 });
      await r.sleep(1600);
      r.caption("Y con «Bs» vuelves a bolívares");
      await r.click(p.getByLabel("Ver en bolívares"), { after: 1600 });
    },
  },
  exportar: {
    title: "¿Cómo saco la planilla o el Excel de la nómina?",
    subtitle: "Exportar Excel, planilla de nómina y planilla en Excel",
    async run(r) {
      const p = r.page;
      r.caption("«Exportar Excel» descarga los pagos del período que elijas");
      await r.point(p.getByRole("button", { name: /Exportar Excel/ }), { ms: 900 });
      await r.sleep(1500);
      r.caption("Para la planilla, primero elige un período");
      await r.click(period(p), { after: 1100 });
      await r.click(p.getByRole("option", { name: "1ra quincena noviembre 2026" }), { after: 1400 });
      r.caption("«Planilla de nómina» la imprime o la guarda en PDF");
      await r.point(p.getByRole("button", { name: /Planilla de nómina/ }), { ms: 900 });
      await r.sleep(1600);
      r.caption("«Planilla en Excel» la descarga para trabajarla en Excel");
      await r.point(p.getByRole("button", { name: /Planilla en Excel/ }), { ms: 900 });
      await r.sleep(1800);
    },
  },
};

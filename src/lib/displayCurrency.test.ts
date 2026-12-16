import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  balanceAmounts,
  exonerationIn,
  ledgerRow,
  ledgerSummary,
  pendingByStudent,
  pendingIn,
  payrollNetIn,
  payrollUsdRate,
  formatAmount,
  inCurrency,
  invoiceUsdRate,
  paymentUsdRate,
  readDisplayCurrency,
  sumKnown,
  vesToUsd,
  writeDisplayCurrency,
} from "./displayCurrency";

describe("preferencia USD | Bs", () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, String(v)),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
    });
  });

  it("arranca en Bs y recuerda USD por colegio", () => {
    expect(readDisplayCurrency("s1")).toBe("VES");
    writeDisplayCurrency("s1", "USD");
    expect(readDisplayCurrency("s1")).toBe("USD");
    expect(readDisplayCurrency("s2")).toBe("VES");
    writeDisplayCurrency("s1", "VES");
    expect(readDisplayCurrency("s1")).toBe("VES");
  });
});

describe("montos de una factura", () => {
  it("toma la tasa USD guardada en la factura", () => {
    expect(paymentUsdRate({ USD: 156.37 })).toBe(156.37);
    expect(paymentUsdRate({ EUR: 170 })).toBeNull();
    expect(paymentUsdRate(null)).toBeNull();
  });

  it("usa la tasa calculada solo para facturas viejas sin tasa", () => {
    expect(invoiceUsdRate({ concept_rates: { USD: 150 }, usd_rate_estimated: 140 })).toEqual({ rate: 150, estimated: false });
    expect(invoiceUsdRate({ concept_rates: null, usd_rate_estimated: 140 })).toEqual({ rate: 140, estimated: true });
    expect(invoiceUsdRate({ concept_rates: null, usd_rate_estimated: null })).toEqual({ rate: null, estimated: false });
  });

  it("convierte con la tasa del día del pago, y sin tasa no inventa", () => {
    expect(vesToUsd(11727.75, 156.37)).toBe(75);
    expect(vesToUsd(100, null)).toBeNull();
    expect(inCurrency(100, null, "VES")).toBe(100);
    expect(inCurrency(100, null, "USD")).toBeNull();
    expect(formatAmount(null, "USD")).toBe("—");
    expect(formatAmount(75, "USD")).toBe("75,00 USD");
  });

  it("los totales cuentan lo que falta por tasa", () => {
    expect(sumKnown([10, null, 5.5])).toEqual({ total: 15.5, missing: 1 });
  });
});

describe("cuotas del estado de cuenta", () => {
  const rates = { USD: 400, EUR: 440 };

  it("una cuota en USD: lo pendiente en sus dólares, y en Bs a la tasa de hoy", () => {
    // 75 $ de cuota; se abonaron 25 $ a 100 Bs/$ → quedan 50 $ guardados como 5.000 Bs.
    const a = balanceAmounts(
      { currency: "USD", original_amount: 75, total_amount: 7500, paid_amount: 2500, balance: 5000, exchange_rate_snapshot: 100 },
      rates,
    );
    expect(a.pendingUsd).toBe(50);
    expect(a.pendingVes).toBe(20000);
    expect(a.paidVes).toBe(2500);
    expect(a.paidUsd).toBe(25);
    expect(a.totalUsd).toBe(75);
    expect(a.totalVes).toBe(22500);
  });

  it("una cuota saldada no depende de la tasa de hoy", () => {
    const a = balanceAmounts(
      { currency: "USD", original_amount: 75, total_amount: 11727.75, paid_amount: 11727.75, balance: 0, exchange_rate_snapshot: 156.37 },
      {},
    );
    expect(a.pendingVes).toBe(0);
    expect(a.pendingUsd).toBe(0);
    expect(a.paidUsd).toBe(75);
  });

  it("una cuota en Bs se pasa a dólares con la tasa de hoy", () => {
    const a = balanceAmounts({ currency: "VES", total_amount: 1000, paid_amount: 200, balance: 800 }, rates);
    expect(a.pendingVes).toBe(800);
    expect(a.pendingUsd).toBe(2);
    expect(a.paidUsd).toBe(0.5);
  });

  it("sin tasa de hoy, lo pendiente en Bs queda desconocido", () => {
    const a = balanceAmounts({ currency: "USD", original_amount: 75, total_amount: 7500, paid_amount: 0, balance: 7500, exchange_rate_snapshot: 100 }, {});
    expect(a.pendingUsd).toBe(75);
    expect(a.pendingVes).toBeNull();
  });

  it("una cuota en EUR se pasa a dólares con las tasas de hoy", () => {
    const a = balanceAmounts({ currency: "EUR", original_amount: 10, total_amount: 4400, paid_amount: 0, balance: 4400, exchange_rate_snapshot: 440 }, rates);
    expect(a.pendingVes).toBe(4400);
    expect(a.pendingUsd).toBe(11);
  });
});

describe("estado de cuenta y morosos", () => {
  const rates = { USD: 400 };
  const fee = { student_id: "s1", currency: "USD", original_amount: 75, total_amount: 7500, paid_amount: 2500, balance: 5000, exchange_rate_snapshot: 100 };

  it("lo pendiente por estudiante, en dólares reales o en Bs de hoy", () => {
    expect(pendingByStudent([fee, { ...fee, balance: 0, paid_amount: 7500 }], rates, "USD")).toEqual({ s1: 50 });
    expect(pendingByStudent([fee], rates, "VES")).toEqual({ s1: 20000 });
    // Sin tasa de hoy, en Bs queda lo que guardó el ledger (nunca 0)
    expect(pendingIn(fee, {}, "VES")).toBe(5000);
  });

  it("cargos = cubierto + pendiente, y lo exonerado no cuenta como pagado", () => {
    expect(ledgerRow(fee, rates, "USD")).toEqual({ total: 75, paid: 25, pending: 50 });
    expect(ledgerRow(fee, rates, "VES")).toEqual({ total: 22500, paid: 2500, pending: 20000 });
    const exonerated = { amount_ves: 1000, original_amount: 10, currency: "USD" };
    expect(exonerationIn(exonerated, rates, "USD")).toBe(10);
    expect(ledgerSummary([fee], [exonerated], rates, "USD")).toEqual({ total: 75, paid: 15, pending: 50 });
    expect(ledgerSummary([fee], [exonerated], rates, "VES")).toEqual({ total: 22500, paid: 1500, pending: 20000 });
  });
});

describe("nómina", () => {
  it("un pago en dólares lleva su tasa y su neto exacto; uno en Bs no tiene tasa", () => {
    const usd = { currency: "USD", exchange_rate: 400, net_amount: 120, net_amount_ves: 48000 };
    const ves = { currency: "VES", exchange_rate: 1, net_amount: 3000, net_amount_ves: 3000 };
    expect(payrollUsdRate(usd)).toBe(400);
    expect(payrollUsdRate(ves)).toBeNull();
    expect(payrollNetIn(usd, "USD")).toBe(120);
    expect(payrollNetIn(usd, "VES")).toBe(48000);
    expect(payrollNetIn(ves, "USD")).toBeNull();
  });
});


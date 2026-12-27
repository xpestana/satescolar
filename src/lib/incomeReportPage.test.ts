import { describe, expect, it } from "vitest";
import { EMPTY_INCOME_FILTERS, incomePageArgs, parseIncomePage } from "./incomeReportPage";

const request = {
  schoolId: "s", schoolYearId: "y", month: "", currency: "VES" as const, filters: EMPTY_INCOME_FILTERS,
};

describe("incomePageArgs", () => {
  it("sends only the filters that have something", () => {
    const args = incomePageArgs({ ...request, month: "2026-03", filters: { ...EMPTY_INCOME_FILTERS, nombre: " Pérez ", rif: "  ", total: "100.5" } }, 20, 40);
    expect(args).toEqual({
      _school_id: "s", _school_year_id: "y", _month: "2026-03", _filters: { nombre: "Pérez", total: 100.5 },
      _currency: "VES", _limit: 20, _offset: 40,
    });
  });

  it("ignores an amount that is not a number", () => {
    expect(incomePageArgs({ ...request, filters: { ...EMPTY_INCOME_FILTERS, otros: "-" } }, null)._filters).toEqual({});
  });

  it("depends on the currency only when an amount is filtered", () => {
    const usd = { ...request, currency: "USD" as const };
    expect(incomePageArgs(usd, 20)).toEqual(incomePageArgs(request, 20));
    expect(incomePageArgs({ ...usd, filters: { ...EMPTY_INCOME_FILTERS, total: "5" } }, 20)._currency).toBe("USD");
  });
});

describe("parseIncomePage", () => {
  it("reads rows, totals and months, and converts each invoice at its rate", () => {
    const page = parseIncomePage({
      total: 31,
      months: ["2026-01"],
      totals: { ves: { total: 100, otros: 5 }, usd: { total: 2 }, without_rate: 1 },
      rows: [
        { id: "a", operacion: 3, fecha: "2026-01-02", rif: null, nombre: "Ana", total: 100, mensualidad: 95, otros: 5, tasa: 50, tasa_estimada: true },
        { id: "b", operacion: 4, total: 10, tasa: null },
      ],
    });
    expect(page.total).toBe(31);
    expect(page.months).toEqual(["2026-01"]);
    expect(page.totalsVes).toEqual({ total: 100, mensualidad: 0, inscripcion: 0, seguro: 0, otros: 5 });
    expect(page.withoutRate).toBe(1);
    expect(page.rows[0]).toMatchObject({ operacion: 3, rif: "", mensualidad: 95, tasa: 50, tasaEstimada: true, totalUsd: 2 });
    expect(page.rows[1]).toMatchObject({ tasa: null, tasaEstimada: false, totalUsd: null });
  });

  it("tolerates an empty answer", () => {
    expect(parseIncomePage(null)).toMatchObject({ total: 0, months: [], rows: [], withoutRate: 0 });
  });
});

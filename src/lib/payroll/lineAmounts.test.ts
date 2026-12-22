// Real numbers from the 2nd fortnight of November 2026 of a school that pays in bolívares at the
// BCV rate (926,36) and builds its payroll on a spreadsheet.

import { describe, expect, it } from "vitest";
import { lineAmounts, prefillAmount, toggleLineCurrency } from "./lineAmounts";
import { buildSalaryPaymentDraft } from "./withholdings/buildPaymentDraft";
import type { SalaryDraftInput, SalaryLine } from "./withholdings/buildPaymentDraft";
import type { PayrollRounding } from "./types";

const RATE = 926.36;

describe("lineAmounts", () => {
  it("keeps the exact bolívares of a line typed in bolívares in a payment in dollars", () => {
    expect(lineAmounts({ amount: 16.88, inVes: true }, "USD", RATE)).toEqual({ amount: 0.0182, amount_ves: 16.88 });
  });

  it("leaves dollar lines and payments in bolívares as they are", () => {
    expect(lineAmounts({ amount: 50, inVes: false }, "USD", RATE)).toEqual({ amount: 50 });
    expect(lineAmounts({ amount: 16.88, inVes: true }, "VES", 1)).toEqual({ amount: 16.88 });
  });

  it("rounds the bolívares to 2 decimals, or keeps them when only the net is rounded", () => {
    expect(lineAmounts({ amount: 16.875, inVes: true }, "USD", RATE, "line").amount_ves).toBe(16.88);
    expect(lineAmounts({ amount: 16.875, inVes: true }, "USD", RATE, "net").amount_ves).toBe(16.875);
  });
});

describe("prefillAmount", () => {
  it("a concept in bolívares stays in bolívares in a payment in dollars", () => {
    expect(prefillAmount(16.88, "VES", "USD", RATE)).toEqual({ amount: 16.88, inVes: true });
  });

  it("a concept in dollars is converted in a payment in bolívares", () => {
    expect(prefillAmount(25, "USD", "VES", RATE)).toEqual({ amount: 23159, inVes: false });
    expect(prefillAmount(25, "USD", "VES", 0)).toBeNull();
    expect(prefillAmount(25, "USD", "USD", 0)).toEqual({ amount: 25, inVes: false });
  });
});

describe("toggleLineCurrency", () => {
  it("keeps the value at the payment's rate", () => {
    expect(toggleLineCurrency({ amount: 50, inVes: false }, RATE)).toEqual({ amount: 46318, inVes: true });
    expect(toggleLineCurrency({ amount: 46318, inVes: true }, RATE)).toEqual({ amount: 50, inVes: false });
    expect(toggleLineCurrency({ amount: 0, inVes: false }, RATE)).toEqual({ amount: 0, inVes: true });
  });
});

/** Vanessa Terán: $25 salary, $85 food bonus, $130 bonus, $100 profit share, SSO and LPH in Bs. */
function vanessa(rounding: PayrollRounding, sso: number, lph: number) {
  const usd = (description: string, amount: number): SalaryLine => ({ concept_kind: "earning", description, amount, isTaxable: true });
  const ves = (description: string, amount: number): SalaryLine => ({
    concept_kind: "deduction",
    description,
    ...lineAmounts({ amount, inVes: true }, "USD", RATE, rounding),
    isTaxable: true,
  });
  const input: SalaryDraftInput = {
    vatEnabled: false,
    islrEnabled: false,
    date: "2026-11-27",
    parameters: [],
    currency: "USD",
    exchangeRate: RATE,
    ariRates: [],
    rounding,
    lines: [usd("Salario", 25), usd("Cestaticket", 85), usd("Bono", 130), usd("Utilidades", 100), ves("SSO", sso), ves("LPH", lph)],
  };
  return buildSalaryPaymentDraft(input);
}

describe("salary payment in dollars with deductions in bolívares", () => {
  it("rounding each line: 16,88 + 3,66 are discounted exactly, not 0,02 $ = 18,53 Bs", () => {
    const draft = vanessa("line", 16.88, 3.66);
    expect(draft.items.find((i) => i.description === "SSO")).toMatchObject({ amount: 0.0182, amount_ves: 16.88 });
    expect(draft.totals.netVes).toBe(314941.86);
  });

  it("rounding only the net gives what the school's spreadsheet paid", () => {
    const draft = vanessa("net", 16.875, 3.65625);
    expect(draft.items.find((i) => i.description === "LPH")?.amount_ves).toBe(3.65625);
    expect(draft.totals.netVes).toBe(314941.87);
  });

  it("dollar lines keep all their bolívares only when the net is rounded", () => {
    const hourly = (rounding: PayrollRounding) =>
      buildSalaryPaymentDraft({
        vatEnabled: false,
        islrEnabled: false,
        date: "2026-11-27",
        parameters: [],
        currency: "USD",
        exchangeRate: 926.3592,
        ariRates: [],
        rounding,
        lines: [{ concept_kind: "earning", description: "84 horas", amount: 25.2, isTaxable: true }],
      }).items[0].amount_ves;
    expect(hourly("line")).toBe(23344.25);
    expect(hourly("net")).toBe(23344.25184);
  });
});

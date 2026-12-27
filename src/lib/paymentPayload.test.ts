import { describe, expect, it } from "vitest";
import { buildPaymentItems, buildPaymentMethods, buildSurplus } from "./paymentPayload";

const fee = {
  id: "b1", school_id: "s", school_year_id: "y", student_id: "st1", plan_concept_id: "pc1", currency: "USD",
  original_amount: 75, exchange_rate_snapshot: 100, total_amount: 7500, paid_amount: 0, balance: 7500,
};
const items = (typed: string, discounts = {}, drafts = {}) =>
  buildPaymentItems({ selected: { b1: typed }, balances: [fee], drafts, discounts, getRate: () => 120, pendingVes: () => 9000 });

describe("buildPaymentItems", () => {
  it("keeps the amount in the currency of the fee and flags partial payments", () => {
    expect(items("6000")[0]).toMatchObject({ student_id: "st1", amount_ves: 6000, original_amount: 50, is_partial: true, discount_type: "none", discount_reason: null });
    expect(items("9000")[0]).toMatchObject({ original_amount: 75, is_partial: false });
  });

  it("keeps the discount apart from the cash", () => {
    const discount = { discountOriginal: 25, discountVes: 3000, amountToPayOriginal: 50, amountToPayVes: 6000, clamped: false };
    expect(items("6000", { b1: discount }, { b1: { type: "fixed", value: "25", reason: " beca " } })[0]).toMatchObject({
      amount_ves: 6000, discount_amount_ves: 3000, discount_original_amount: 25, discount_type: "fixed", discount_value: 25,
      discount_reason: "beca", is_partial: false,
    });
  });
});

describe("buildPaymentMethods", () => {
  it("skips empty methods and fills the date", () => {
    const base = { method: "zelle", currency: "USD", exchange_rate: "120", amount_ves: "6000", reference_code: "", bank_name: "", payment_date: "", details: "" };
    expect(buildPaymentMethods([{ ...base, amount_original: "" }, { ...base, amount_original: "50" }], "2026-12-27")).toEqual([
      { method: "zelle", currency: "USD", amount_original: 50, exchange_rate: 120, amount_ves: 6000, reference_code: null, bank_name: null, payment_date: "2026-12-27", details: null },
    ]);
  });
});

describe("buildSurplus", () => {
  const base = { differenceVes: 10.004, usedCreditVes: 0, familyId: "f1", invoiceNumber: " 15 ", observations: "" };

  it("sends the surplus where the user chose", () => {
    expect(buildSurplus({ ...base, action: "none" })).toEqual({ others: [], credits: [] });
    expect(buildSurplus({ ...base, action: "otros" }).others).toEqual([{ amount_ves: 10, invoice_number: "15" }]);
    expect(buildSurplus({ ...base, action: "credit" }).credits).toEqual([
      { family_id: "f1", entry_type: "credit", amount_ves: 10, note: "Sobrante de factura 15" },
    ]);
  });

  it("discounts the credit used, and never without a family", () => {
    expect(buildSurplus({ ...base, action: "none", usedCreditVes: 30 }).credits[0]).toMatchObject({ entry_type: "debit", amount_ves: 30 });
    expect(buildSurplus({ ...base, action: "credit", usedCreditVes: 30, familyId: null }).credits).toEqual([]);
  });
});

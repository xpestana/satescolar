import { describe, expect, it } from "vitest";
import {
  chargeBalance,
  editWrites,
  exonerateBalance,
  releaseCoverage,
  reopenForEdit,
  reversalWrites,
  toBalanceWrite,
  type LedgerBalance,
} from "./paymentBalances";

const fee = (over: Partial<LedgerBalance> = {}): LedgerBalance => ({
  id: "b1",
  school_id: "s1",
  school_year_id: "y1",
  student_id: "st1",
  plan_concept_id: "pc1",
  currency: "USD",
  original_amount: 75,
  exchange_rate_snapshot: 100,
  total_amount: 7500,
  paid_amount: 0,
  balance: 7500,
  ...over,
});
const date = "2026-12-27";

describe("chargeBalance", () => {
  it("settles exactly with installments at different rates (25$ + 50$ = 75$)", () => {
    const first = chargeBalance(fee(), { amountVes: 2500, rate: 100, date });
    expect(first).toMatchObject({ balance: 5000, paid_amount: 2500, status: "partial" });
    const second = chargeBalance({ ...fee(), ...first }, { amountVes: 6000, rate: 120, date });
    expect(second).toEqual({
      exchange_rate_snapshot: 120, total_amount: 9000, paid_amount: 9000, balance: 0, status: "paid", last_payment_date: date,
    });
  });

  it("the ad-hoc discount covers the fee like cash", () => {
    const discount = { discountOriginal: 25, discountVes: 2500, amountToPayOriginal: 50, amountToPayVes: 5000, clamped: false };
    expect(chargeBalance(fee(), { amountVes: 5000, discount, rate: 100, date })).toMatchObject({ balance: 0, status: "paid" });
  });

  it("absorbs residuals of up to 1 Bs, not more", () => {
    const ves = fee({ currency: "VES", original_amount: 1000, exchange_rate_snapshot: 1, total_amount: 1000, balance: 1000 });
    expect(chargeBalance(ves, { amountVes: 999, rate: 1, date }).status).toBe("paid");
    expect(chargeBalance(ves, { amountVes: 998.5, rate: 1, date })).toMatchObject({ balance: 1.5, status: "partial" });
  });
});

describe("releaseCoverage", () => {
  it("gives back cash and discount", () => {
    const paid = fee({ paid_amount: 7500, balance: 0 });
    expect(releaseCoverage(paid, { plan_concept_id: "pc1", amount_ves: 5000, discount_amount_ves: 2500 }))
      .toEqual({ paid_amount: 0, balance: 7500, status: "pending" });
    expect(releaseCoverage(paid, { plan_concept_id: "pc1", amount_ves: 5000 }))
      .toEqual({ paid_amount: 2500, balance: 5000, status: "partial" });
  });
});

describe("reversalWrites", () => {
  const paid = fee({ paid_amount: 7500, balance: 0 });

  it("adds up two lines of the same fee and remembers the loaded values", () => {
    const line = { student_id: "st1", plan_concept_id: "pc1", amount_ves: 3000 };
    expect(reversalWrites([paid], [line, line], null)).toEqual([
      { id: "b1", expected_paid: 7500, expected_balance: 0, paid_amount: 1500, balance: 6000, status: "partial" },
    ]);
  });

  it("uses the student of the payment for old lines and skips fees that no longer exist", () => {
    const items = [
      { student_id: null, plan_concept_id: "pc1", amount_ves: 7500 },
      { student_id: "st1", plan_concept_id: "deleted", amount_ves: 10 },
    ];
    expect(reversalWrites([paid], items, "st1")).toHaveLength(1);
    expect(reversalWrites([paid], items, null)).toHaveLength(0);
  });
});

describe("editWrites", () => {
  const paid = fee({ paid_amount: 7500, balance: 0 });
  const oldItem = { student_id: "st1", plan_concept_id: "pc1", amount_ves: 7500, original_amount: 75 };

  it("saving a payment without changes leaves the fee as it was", () => {
    const [write] = editWrites([paid], [oldItem], [{ balanceId: "b1", amountVes: 7500, rate: 100, date }]);
    expect(write).toMatchObject({ expected_paid: 7500, expected_balance: 0, paid_amount: 7500, balance: 0, status: "paid" });
  });

  it("a fee taken out of the payment is owed again", () => {
    const other = fee({ id: "b2", plan_concept_id: "pc2" });
    const writes = editWrites([paid, other], [oldItem], [{ balanceId: "b2", amountVes: 2500, rate: 100, date }]);
    expect(writes.find((w) => w.id === "b1")).toMatchObject({ balance: 7500, paid_amount: 0, status: "pending" });
    expect(writes.find((w) => w.id === "b2")).toMatchObject({ balance: 5000, paid_amount: 2500, status: "partial" });
  });

  it("does not guess when a selected fee was deleted", () => {
    expect(() => editWrites([paid], [], [{ balanceId: "x", amountVes: 1, rate: 1, date }])).toThrow(/ya no existe/);
  });

  it("reopening never gives back more than the fee is worth", () => {
    expect(reopenForEdit(fee({ paid_amount: 100, balance: 7400 }), oldItem).balance).toBe(7500);
  });
});

describe("exonerateBalance", () => {
  it("closes the fee at today's rate", () => {
    expect(toBalanceWrite(fee(), exonerateBalance(fee(), 120))).toEqual({
      id: "b1", expected_paid: 0, expected_balance: 7500,
      exchange_rate_snapshot: 120, total_amount: 9000, paid_amount: 9000, balance: 0, status: "exonerated",
    });
  });
});

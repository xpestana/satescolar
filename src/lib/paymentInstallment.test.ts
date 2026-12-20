import { describe, expect, it } from "vitest";
import { distributeAsInstallment, settledConceptAmount, typedConceptAmount } from "./paymentInstallment";

describe("typedConceptAmount", () => {
  it("keeps what is typed so the field does not jump", () => {
    expect(typedConceptAmount("1", 18948.06)).toBe("1");
    expect(typedConceptAmount("18000", 18948.06)).toBe("18000");
    expect(typedConceptAmount("180.5", 18948.06)).toBe("180.5");
    expect(typedConceptAmount("", 18948.06)).toBe("");
  });
  it("caps at the pending amount and rejects negatives", () => {
    expect(typedConceptAmount("20000", 18948.06)).toBe("18948.06");
    expect(typedConceptAmount("-5", 100)).toBe("0");
  });
});

describe("settledConceptAmount", () => {
  it("formats with 2 decimals within 0..pending", () => {
    expect(settledConceptAmount("18000", 18948.06)).toBe("18000.00");
    expect(settledConceptAmount("", 100)).toBe("0.00");
    expect(settledConceptAmount("150", 100)).toBe("100.00");
  });
});

describe("distributeAsInstallment", () => {
  const c = (id: string, amount: number, locked = false) => ({ id, amount, locked });

  it("turns one selected cuota into an abono for what was paid", () => {
    const r = distributeAsInstallment([c("ago", 18948.06)], 18000);
    expect(r).toEqual({ ok: true, amounts: { ago: "18000.00" }, partialId: "ago", removed: [] });
  });

  it("pays cuotas in order and leaves the last one partial", () => {
    const r = distributeAsInstallment([c("jul", 100), c("ago", 100), c("sep", 100)], 150);
    expect(r).toEqual({ ok: true, amounts: { jul: "100.00", ago: "50.00" }, partialId: "ago", removed: ["sep"] });
  });

  it("puts the abono on the chosen cuota", () => {
    const r = distributeAsInstallment([c("jul", 100), c("ago", 100)], 150, "jul");
    expect(r).toEqual({ ok: true, amounts: { ago: "100.00", jul: "50.00" }, partialId: "jul", removed: [] });
  });

  it("keeps discounted cuotas whole", () => {
    const r = distributeAsInstallment([c("jul", 80, true), c("ago", 100)], 120);
    expect(r).toEqual({ ok: true, amounts: { jul: "80.00", ago: "40.00" }, partialId: "ago", removed: [] });
  });

  it("refuses when nothing is paid, when it already covers, or when discounts take it all", () => {
    expect(distributeAsInstallment([c("ago", 100)], 0).ok).toBe(false);
    expect(distributeAsInstallment([c("ago", 100)], 100).ok).toBe(false);
    expect(distributeAsInstallment([c("jul", 80, true), c("ago", 100)], 70).ok).toBe(false);
    expect(distributeAsInstallment([c("jul", 80, true)], 50).ok).toBe(false);
  });
});

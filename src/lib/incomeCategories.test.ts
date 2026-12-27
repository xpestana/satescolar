import { describe, expect, it } from "vitest";
import { splitIncome } from "./incomeCategories";

const item = (concept_type: string | null, amount_ves: number | null) => ({
  amount_ves,
  payment_plan_concepts: { payment_concepts: { concept_type } },
});

describe("splitIncome", () => {
  it("puts each concept type in its column", () => {
    expect(
      splitIncome({ payment_items: [item("mensualidad", 100), item("mensualidad", 50), item("inscripcion", 30), item("seguro_escolar", 20)] }),
    ).toEqual({ mensualidad: 150, inscripcion: 30, seguro: 20, otros: 0 });
  });

  it("counts special fees and any other type as Otros, with the free lines", () => {
    expect(
      splitIncome({ payment_items: [item("otro", 40), item("laboratorio", 5)], payment_others: [{ amount_ves: 7 }] }).otros,
    ).toBe(52);
  });

  it("does not lose a line whose concept was not found", () => {
    expect(splitIncome({ payment_items: [{ amount_ves: 9, payment_plan_concepts: null }, item(null, 1)] }).otros).toBe(10);
  });

  it("returns zeros for a payment without lines or amounts", () => {
    const zeros = { mensualidad: 0, inscripcion: 0, seguro: 0, otros: 0 };
    expect(splitIncome({})).toEqual(zeros);
    expect(splitIncome({ payment_items: [item("otro", null)], payment_others: null })).toEqual(zeros);
  });
});

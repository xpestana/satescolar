import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS } from "./paymentsReport";
import { buildReportPage, paymentsReportArgs, reportTotals, type PaymentsReportPageData } from "./paymentsReportPage";

const data: PaymentsReportPageData = {
  total: 45,
  totals: {
    lines: 50, amount_ves: 1000, discount_ves: 10, exonerated_ves: 5, amount_usd: 20, discount_usd: 0.2,
    exonerated_usd: 0.1, without_rate: 1,
  },
  concept_types: ["mensualidad"],
  currencies: ["USD"],
  row_ids: ["p2", "exoneration:e1", "p1"],
  payments: [
    { id: "p1", invoice_number: "10", invoice_name: "Titular", status: "completed", concept_rates: { USD: 50 } },
    { id: "p2", invoice_number: "9", status: "voided" },
  ],
  items: [{ id: "i1", payment_id: "p1", student_id: "s1", plan_concept_id: "pc1", amount_ves: 100 }],
  methods: [{ payment_id: "p1", method: "m1", currency: "VES" }],
  others: [{ id: "o1", payment_id: "p2", amount_ves: 7, notes: "Carnet" }],
  exonerations: [{ id: "e1", student_id: "s2", plan_concept_id: "pc1", amount_ves: 30, created_at: "2026-02-03T10:00:00Z" }],
  credits: [{ entry_type: "credit", amount_ves: 4, source_payment_id: "p1" }],
  students: [
    { id: "s1", name: "Ana Pérez", document_id: "V-1", family: "Pérez", enrolled: true, grade_level: "1er_ano", section_name: "A", is_technical: false },
    { id: "s2", name: "Luis Gil", document_id: null, family: null, enrolled: false, grade_level: null, section_name: null, is_technical: null },
  ],
  plan_concepts: [{ id: "pc1", plan_id: "pl", plan_name: "Anual", currency: "USD", concept_id: "c1", concept_name: "Enero", concept_type: "mensualidad", lineage_id: "l1" }],
};

describe("paymentsReportArgs", () => {
  it("sends nothing to filter when there are no filters", () => {
    expect(paymentsReportArgs("s", "y", EMPTY_FILTERS, { key: "invoiceNumber", direction: "asc" }, 20, 20)).toEqual({
      _school_id: "s", _school_year_id: "y", _filters: {}, _sort: "invoiceNumber", _descending: false, _limit: 20, _offset: 20,
    });
  });

  it("sends the active filters, with the amounts as numbers", () => {
    const filters = { ...EMPTY_FILTERS, search: "ana", status: "voided" as const, minAmount: "0", onlyPartial: true };
    const args = paymentsReportArgs("s", "y", filters, { key: "familyName", direction: "desc" }, null);
    expect(args._filters).toEqual({ search: "ana", status: "voided", minAmount: 0, onlyPartial: true });
    expect(args).toMatchObject({ _sort: "familyName", _descending: true, _limit: null });
  });
});

describe("buildReportPage", () => {
  const page = buildReportPage(data, { m1: "Zelle" });

  it("keeps the order of the database, with the waived fees without invoice in their place", () => {
    expect(page.rows.map((r) => r.id)).toEqual(["p2", "exoneration:e1", "p1"]);
  });

  it("resolves student, grade, family, plan, method and credit of each invoice", () => {
    expect(page.rows[2]).toMatchObject({
      studentsLabel: "Ana Pérez", familyName: "Pérez", plansLabel: "Anual", conceptsLabel: "Enero",
      methodsLabel: "Zelle", amountVes: 100, usdRate: 50, creditGeneratedVes: 4,
    });
    expect(page.rows[2].gradesLabel).toMatch(/ - A$/);
    // Not enrolled in the year: no grade
    expect(page.rows[1]).toMatchObject({ studentsLabel: "Luis Gil", gradesLabel: "", exoneratedVes: 30 });
  });

  it("gives the printed invoice its concepts by id and lineage", () => {
    expect(page.paymentsById.get("p1")?.payment_items[0].payment_plan_concepts).toEqual({
      concept_id: "c1", payment_concepts: { id: "c1", name: "Enero", lineage_id: "l1" },
    });
    expect(page.paymentsById.get("p2")?.payment_others).toHaveLength(1);
    expect(page.studentSections.s1).toBe("A");
  });

  it("is empty while there is no data", () => {
    expect(buildReportPage(undefined, {}).rows).toEqual([]);
    expect(reportTotals(undefined)).toMatchObject({ payments: 0, lines: 0, amountVes: 0 });
  });
});

describe("reportTotals", () => {
  it("counts every invoice that matches, not only the page", () => {
    expect(reportTotals(data)).toEqual({
      payments: 45, lines: 50, amountVes: 1000, discountVes: 10, exoneratedVes: 5,
      amountUsd: 20, discountUsd: 0.2, exoneratedUsd: 0.1, withoutRate: 1,
    });
  });
});

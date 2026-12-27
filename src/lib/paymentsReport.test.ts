import { describe, it, expect } from "vitest";
import {
  EMPTY_FILTERS,
  hasActiveFilters,
  pageCount,
} from "./paymentsReport";
import { buildPaymentReportRows } from "./paymentsReportRows";

describe("hasActiveFilters", () => {
  it("es falso con los filtros vacíos", () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  });
  it("es verdadero al tocar cualquiera", () => {
    expect(hasActiveFilters({ ...EMPTY_FILTERS, search: "ana" })).toBe(true);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, onlyPartial: true })).toBe(true);
  });
});

describe("pageCount", () => {
  it("calcula el número de páginas, mínimo 1", () => {
    expect([pageCount(0), pageCount(20), pageCount(21)]).toEqual([1, 1, 2]);
  });
});

describe("buildPaymentReportRows", () => {
  // Caso real: una sola factura familiar que cubre cuotas de tres hermanos
  const familyPayment = {
    id: "p1",
    invoice_number: "016397",
    control_number: "00-016497",
    payment_date: "2025-10-15",
    created_at: "2025-10-15T10:00:00Z",
    status: "completed",
    total_amount_ves: 27876,
    invoice_name: "MILLY TERESITA ALBORNOZ RAMIREZ",
    invoice_rif: "V-16307134",
    observations: "",
    student_id: null,
  };

  const methodEntries = [
    { payment_id: "p1", method: "m1", bank_name: "PROVINCIAL", reference_code: "REF-1", currency: "VES" },
    { payment_id: "p1", method: "m1", bank_name: "PROVINCIAL", reference_code: "REF-1", currency: "VES" },
  ];

  const items = [
    { id: "i1", payment_id: "p1", student_id: "s1", plan_concept_id: "pc-ins", amount_ves: 14933.57, original_amount: null, discount_amount_ves: 0, is_partial: false },
    { id: "i2", payment_id: "p1", student_id: "s2", plan_concept_id: "pc-ins", amount_ves: 4977.86, original_amount: null, discount_amount_ves: 0, is_partial: false },
    { id: "i3", payment_id: "p1", student_id: "s3", plan_concept_id: "pc-sep", amount_ves: 7964.57, original_amount: null, discount_amount_ves: 0, is_partial: true },
  ];

  const context = {
    studentNames: { s1: "SARA BEATRIZ LEAL", s2: "MILLY ANDREA LEAL", s3: "JUAN ANDRES LEAL" },
    studentDocuments: { s1: "V-34856282", s2: "V-34075293", s3: "V-34075282" },
    studentGrades: { s1: "2do Año - U", s2: "3er Año - U", s3: "4to Año - U" },
    studentFamilies: { s1: "ALBORNOZ RAMIREZ", s2: "ALBORNOZ RAMIREZ", s3: "ALBORNOZ RAMIREZ" },
    methodLabels: { m1: "Transferencia Bancaria" },
    planConcepts: {
      "pc-ins": { plan_id: "plan-1", plan_name: "Plan Anual", currency: "VES", concept_id: "c1", concept_name: "Matricula INS", concept_type: "inscripcion" },
      "pc-sep": { plan_id: "plan-1", plan_name: "Plan Anual", currency: "VES", concept_id: "c2", concept_name: "Mes de Septiembre", concept_type: "mensualidad" },
      "pc-oct": { plan_id: "plan-1", plan_name: "Plan Anual", currency: "VES", concept_id: "c3", concept_name: "Mes de Octubre", concept_type: "mensualidad" },
      "pc-mar": { plan_id: "plan-1", plan_name: "Plan Anual", currency: "VES", concept_id: "c4", concept_name: "Mes de Marzo", concept_type: "mensualidad" },
    },
  };

  it("lleva la tasa de la factura, la calculada de las viejas, y ninguna si no hay", () => {
    const rows = buildPaymentReportRows({
      payments: [
        { ...familyPayment, id: "a", concept_rates: { USD: 156.37 } },
        { ...familyPayment, id: "b", concept_rates: null, usd_rate_estimated: 122.84 },
        { ...familyPayment, id: "c", concept_rates: null },
      ],
    }, context);
    expect(rows.map((r) => [r.usdRate, r.usdRateEstimated])).toEqual([[156.37, false], [122.84, true], [null, false]]);
  });

    it("una factura familiar con 3 hijos es UNA fila con 3 líneas", () => {
    const rows = buildPaymentReportRows({ payments: [familyPayment], items, methodEntries }, context);
    expect(rows).toHaveLength(1);
    const invoice = rows[0];
    expect(invoice.invoiceNumber).toBe("016397");
    expect(invoice.lines).toHaveLength(3);
    expect(invoice.studentNames).toEqual(["SARA BEATRIZ LEAL", "MILLY ANDREA LEAL", "JUAN ANDRES LEAL"]);
    expect(invoice.conceptsLabel).toBe("Matricula INS, Mes de Septiembre");
    expect(invoice.gradesLabel).toBe("2do Año - U · 3er Año - U · 4to Año - U");
    expect(invoice.familyName).toBe("ALBORNOZ RAMIREZ");
    expect(invoice.amountVes).toBe(27876);
    expect(invoice.paymentTotalVes).toBe(27876);
    expect(invoice.hasPartial).toBe(true);
    // Los métodos repetidos no se duplican en la etiqueta
    expect(invoice.methodsLabel).toBe("Transferencia Bancaria");
    expect(invoice.plansLabel).toBe("Plan Anual");
  });

  it("suma 'Otros' y la exoneración aplicada en esa misma factura", () => {
    const rows = buildPaymentReportRows({
      payments: [familyPayment],
      items,
      methodEntries,
      others: [{ id: "o1", payment_id: "p1", amount_ves: 200, notes: "Uniforme" }],
      exonerations: [{
        id: "e1", payment_id: "p1", student_id: "s2", plan_concept_id: "pc-oct", amount_ves: 500,
        original_amount: null, currency: "VES", reason: "Hijo de personal", created_at: "2025-10-15T11:00:00Z",
      }],
    }, context);
    expect(rows).toHaveLength(1);
    expect(rows[0].lines).toHaveLength(5);
    expect(rows[0].exoneratedVes).toBe(500);
    expect(rows[0].amountVes).toBe(28076);
    expect(rows[0].lines.map((l) => l.kind)).toEqual(["cuota", "cuota", "cuota", "otros", "exoneracion"]);
  });

  it("refleja el saldo a favor que la factura generó y el que consumió", () => {
    const rows = buildPaymentReportRows({
      payments: [familyPayment],
      items,
      credits: [
        { entry_type: "credit", amount_ves: 20.43, source_payment_id: "p1" },
        { entry_type: "debit", amount_ves: 15, applied_payment_id: "p1" },
        { entry_type: "credit", amount_ves: 99, source_payment_id: "otra-factura" },
      ],
    }, context);
    expect(rows[0].creditGeneratedVes).toBe(20.43);
    expect(rows[0].creditUsedVes).toBe(15);
  });

  it("una exoneración sin factura es su propia fila, con su fecha", () => {
    const rows = buildPaymentReportRows({
      payments: [],
      exonerations: [{
        id: "e2", payment_id: null, student_id: "s1", plan_concept_id: "pc-mar", amount_ves: 300,
        currency: "VES", reason: "Beca", created_at: "2025-10-05T12:00:00Z",
      }],
    }, context);
    expect(rows).toHaveLength(1);
    expect(rows[0].paymentId).toBeNull();
    expect(rows[0].invoiceNumber).toBe("");
    expect(rows[0].paymentDate).toBe("2025-10-05");
    expect(rows[0].exoneratedVes).toBe(300);
    expect(rows[0].lines[0].conceptName).toBe("Mes de Marzo");
  });
});

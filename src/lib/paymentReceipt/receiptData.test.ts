import { describe, expect, it } from "vitest";
import { buildPaymentReceiptData, type ReceiptSource } from "./receiptData";

const school = { name: "Go For English", rif: "J-508727096", address: "Av. Costanera", email: "cobranza@colegio.com", phone: null };

function source(overrides: Partial<ReceiptSource> = {}): ReceiptSource {
  return {
    school,
    payment: {
      id: "abcdef12-3456",
      payment_date: "2026-12-03",
      status: "completed",
      invoice_number: "016836",
      control_number: "00-1234",
      invoice_name: "María Pérez",
      invoice_rif: "V-12345678",
      total_amount_ves: 15637,
      student_id: "s1",
      concept_rates: { USD: 156.37 },
    },
    items: [
      { student_id: "s1", concept_name: "Mensualidad Diciembre", amount_ves: 15637, discount_amount_ves: 0, discount_reason: null, is_partial: false },
    ],
    others: [],
    methods: [
      { label: "Pago móvil", currency: "VES", amount_original: 15637, amount_ves: 15637, exchange_rate: 1, reference_code: "998877" },
    ],
    studentNames: { s1: "Ana Pérez" },
    ...overrides,
  };
}

describe("buildPaymentReceiptData", () => {
  it("fills the header fields from the payment", () => {
    const data = buildPaymentReceiptData(source());
    expect(data.students).toBe("Ana Pérez");
    expect(data.date).toBe("3/12/2026");
    expect(data.representative).toBe("María Pérez");
    expect(data.representativeId).toBe("V-12345678");
    expect(data.invoiceNumber).toBe("016836");
    expect(data.voided).toBe(false);
    expect(data.fileName).toBe("recibo_016836.pdf");
  });

  it("lists each concept with its amount and discount, and the total", () => {
    const data = buildPaymentReceiptData(source());
    expect(data.concepts).toEqual([{ concept: "Mensualidad Diciembre", amount: "Bs. 15.637,00", discount: "—" }]);
    expect(data.total).toEqual({ concept: "Total pagado", amount: "Bs. 15.637,00", discount: "—" });
  });

  it("shows the invoice's USD rate for a payment in bolívares and the equivalent in dollars", () => {
    const data = buildPaymentReceiptData(source());
    expect(data.methods).toEqual([{ method: "Pago móvil (Bs. 15.637,00)", rate: "156,37", reference: "998877" }]);
    expect(data.usdNote).toBe("Equivalente a 100,00 USD a la tasa BCV 156,37 del día del pago.");
  });

  it("shows the entry's own rate and amount for a payment in dollars", () => {
    const data = buildPaymentReceiptData(source({
      methods: [{ label: "Zelle", currency: "USD", amount_original: 100, amount_ves: 15637, exchange_rate: 156.37, reference_code: null }],
    }));
    expect(data.methods).toEqual([{ method: "Zelle (100,00 USD)", rate: "156,37", reference: "—" }]);
  });

  it("names the student on each line when the invoice covers several, in charge order", () => {
    const data = buildPaymentReceiptData(source({
      payment: { ...source().payment, student_id: null },
      items: [
        { student_id: "s2", concept_name: "Mensualidad", amount_ves: 100, discount_amount_ves: 0, discount_reason: null, is_partial: true },
        { student_id: "s1", concept_name: "Mensualidad", amount_ves: 200, discount_amount_ves: 0, discount_reason: null, is_partial: false },
      ],
      studentNames: { s1: "Ana Pérez", s2: "Luis Pérez" },
    }));
    expect(data.students).toBe("Luis Pérez, Ana Pérez");
    expect(data.concepts.map((c) => c.concept)).toEqual(["Mensualidad — Luis Pérez (abono)", "Mensualidad — Ana Pérez"]);
  });

  it("adds the 'Otros' lines and sums the discounts with their reasons", () => {
    const data = buildPaymentReceiptData(source({
      items: [
        { student_id: "s1", concept_name: "Mensualidad", amount_ves: 7818.5, discount_amount_ves: 7818.5, discount_reason: "Ingreso a mitad de mes", is_partial: false },
      ],
      others: [{ amount_ves: 20.43, notes: "Sobrante" }],
    }));
    expect(data.concepts[0].discount).toBe("Bs. 7.818,50");
    expect(data.concepts[1]).toEqual({ concept: "Otros — Sobrante", amount: "Bs. 20,43", discount: "—" });
    expect(data.total.discount).toBe("Bs. 7.818,50");
    expect(data.discountReasons).toBe("Ingreso a mitad de mes");
  });

  it("falls back to the primary representative when the invoice has no holder", () => {
    const data = buildPaymentReceiptData(source({
      payment: { ...source().payment, invoice_name: null, invoice_rif: "J-1" },
      representative: { name: "Pedro Pérez", documentId: "V-999" },
    }));
    expect(data.representative).toBe("Pedro Pérez");
    expect(data.representativeId).toBe("V-999");
  });

  it("handles a payment without rate, number, students or methods", () => {
    const data = buildPaymentReceiptData(source({
      payment: { ...source().payment, invoice_number: " ", concept_rates: null, payment_date: null, invoice_name: null, status: "voided" },
      items: [],
      methods: [],
      studentNames: {},
    }));
    expect(data.students).toBe("—");
    expect(data.date).toBe("—");
    expect(data.representative).toBe("—");
    expect(data.usdNote).toBeNull();
    expect(data.invoiceNumber).toBeNull();
    expect(data.voided).toBe(true);
    expect(data.fileName).toBe("recibo_abcdef12.pdf");
  });
});

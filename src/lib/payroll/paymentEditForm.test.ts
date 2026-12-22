import { describe, expect, it } from "vitest";
import { documentsFromPayment, linesFromPayment, paidEditProblem } from "./paymentEditForm";
import { NO_ISLR_CONCEPT } from "@/lib/payroll/withholdings/beneficiaryFormSchema";
import type { PaymentForEdit } from "@/hooks/payroll/usePayrollPaymentForEdit";

const item = (patch: Partial<PaymentForEdit["items"][number]>): PaymentForEdit["items"][number] => ({
  id: "i",
  concept_id: null,
  concept_kind: "earning",
  description: "",
  amount: 0,
  amount_ves: null,
  receipt_text: null,
  unpaid_hours: null,
  withholding_id: null,
  contribution_id: null,
  ...patch,
});

describe("paidEditProblem", () => {
  it("asks for a reference and a date that isn't in the future", () => {
    expect(paidEditProblem("  ", "2026-12-10", "2026-12-16")).toMatch(/referencia/);
    expect(paidEditProblem("123", "", "2026-12-16")).toMatch(/fecha/);
    expect(paidEditProblem("123", "2026-12-17", "2026-12-16")).toMatch(/futura/);
    expect(paidEditProblem("123", "2026-12-16", "2026-12-16")).toBeNull();
  });
});

describe("linesFromPayment", () => {
  it("keeps the typed lines and leaves out the automatic ones", () => {
    const { lines, unpaidHours } = linesFromPayment({
      items: [
        item({ concept_id: "c1", description: "Sueldo base", amount: 1500, receipt_text: "Sueldo | {dias} días | {monto}" }),
        item({ concept_kind: "deduction", description: "Retención ISLR (AR-I 2 %)", amount: 30, withholding_id: "w1" }),
        item({ concept_kind: "deduction", description: "IVSS", amount: 12, contribution_id: "ct1" }),
        item({ concept_kind: "deduction", description: "Permiso no justificado (8 h)", amount: 50, unpaid_hours: 8 }),
        item({ concept_kind: "deduction", description: "Préstamo", amount: 100 }),
      ],
    });
    expect(lines.map((l) => l.description)).toEqual(["Sueldo base", "Préstamo"]);
    expect(lines[0]).toMatchObject({ concept_id: "c1", amount: "1500", receipt_text: "Sueldo | {dias} días | {monto}" });
    expect(unpaidHours).toBe("8");
  });
});

describe("linesFromPayment in dollars", () => {
  it("opens in bolívares the lines that were typed in bolívares", () => {
    const { lines } = linesFromPayment({
      currency: "USD",
      exchange_rate: 926.36,
      items: [
        item({ description: "Sueldo", amount: 50, amount_ves: 46318 }),
        item({ concept_kind: "deduction", description: "SSO", amount: 0.0182, amount_ves: 16.88 }),
        item({ description: "Viejo", amount: 10, amount_ves: null }),
      ],
    });
    expect(lines.map((l) => [l.amount, l.inVes])).toEqual([
      ["50", false],
      ["16.88", true],
      ["10", false],
    ]);
  });

  it("never in a payment in bolívares", () => {
    const { lines } = linesFromPayment({ currency: "VES", exchange_rate: 1, items: [item({ amount: 16.88, amount_ves: 16.88 })] });
    expect(lines[0]).toMatchObject({ amount: "16.88", inVes: false });
  });
});

describe("documentsFromPayment", () => {
  const document = {
    id: "d1",
    document_type: "invoice" as const,
    document_number: "A-1",
    control_number: "00-1",
    issue_date: "2026-12-09",
    taxable_base: 1000,
    exempt_amount: 0,
    vat_rate_pct: 16,
    vat_amount: 160,
    total_amount: 1160,
    islr_concept_id: null,
    is_petty_cash: false,
    is_vat_not_itemized: false,
    is_non_compliant: false,
  };
  const withholding = {
    id: "w1",
    document_id: "d1",
    tax_type: "vat" as const,
    status: "issued",
    rate_pct: 100,
    is_override: true,
    override_reason: "Contribuyente sin RIF vigente",
    voucher_number: "20261200000086",
    requested_voucher_number: "20261200000086",
  };

  it("brings back the invoice, its percentage exception and its voucher number", () => {
    let n = 0;
    const [doc] = documentsFromPayment({ documents: [document], withholdings: [withholding] }, () => `k${n++}`);
    expect(doc).toMatchObject({
      key: "k0",
      documentNumber: "A-1",
      taxableBase: "1000",
      exemptAmount: "",
      vatAmount: "160",
      islrConceptId: NO_ISLR_CONCEPT,
      vatOverrideOn: true,
      vatOverridePct: "100",
      overrideReason: "Contribuyente sin RIF vigente",
      vatVoucherNumber: "20261200000086",
      islrVoucherNumber: "",
      islrOverrideOn: false,
    });
  });

  it("uses the number set aside on an unpaid payment", () => {
    const [doc] = documentsFromPayment(
      {
        documents: [{ ...document, islr_concept_id: "c9" }],
        withholdings: [{ ...withholding, tax_type: "islr", is_override: false, voucher_number: null, requested_voucher_number: "20261200000007" }],
      },
      () => "k"
    );
    expect(doc).toMatchObject({ islrConceptId: "c9", islrVoucherNumber: "20261200000007", islrOverrideOn: false, vatVoucherNumber: "" });
  });
});

// Turns a saved payment back into what its form edits. Pure, so it's tested on its own.

import type { EditableDocument } from "@/components/payroll/PurchaseDocumentFields";
import type { PaymentForEdit } from "@/hooks/payroll/usePayrollPaymentForEdit";
import { round2 } from "@/lib/payroll/calculateNet";
import type { ConceptKind } from "@/lib/payroll/types";
import { NO_ISLR_CONCEPT } from "@/lib/payroll/withholdings/beneficiaryFormSchema";

/** What's wrong with the reference and date of a paid payment being edited, if anything. */
export function paidEditProblem(reference: string, date: string, today: string): string | null {
  if (!reference.trim()) return "Indique la referencia del pago.";
  if (reference.trim().length > 100) return "La referencia no puede pasar de 100 caracteres.";
  if (!date) return "Indique la fecha del pago.";
  if (date > today) return "La fecha del pago no puede ser futura.";
  return null;
}

export interface SavedLine {
  concept_id: string | null;
  description: string;
  concept_kind: ConceptKind;
  /** In the payment's currency, or in bolívares when `inVes`. */
  amount: string;
  /** A line of a payment in dollars that was typed in bolívares. */
  inVes: boolean;
  receipt_text: string;
}

/** The lines typed on a salary payment, without the automatic ones (AR-I, parafiscales, hours). */
export function linesFromPayment(
  payment: Pick<PaymentForEdit, "items"> & Partial<Pick<PaymentForEdit, "currency" | "exchange_rate">>
): { lines: SavedLine[]; unpaidHours: string } {
  const rate = payment.exchange_rate ?? 0;
  // In dollars, a line whose bolívares aren't its dollars at the rate was typed in bolívares.
  const typedInVes = (i: PaymentForEdit["items"][number]) =>
    payment.currency === "USD" && i.amount_ves != null && round2(i.amount * rate) !== round2(i.amount_ves);
  const hours = payment.items.find((i) => i.unpaid_hours != null)?.unpaid_hours;
  const lines = payment.items
    .filter((i) => !i.withholding_id && !i.contribution_id && i.unpaid_hours == null)
    .map((i) => ({
      concept_id: i.concept_id,
      description: i.description,
      concept_kind: i.concept_kind,
      amount: String(typedInVes(i) ? i.amount_ves : i.amount),
      inVes: typedInVes(i),
      receipt_text: i.receipt_text ?? "",
    }));
  return { lines, unpaidHours: hours ? String(hours) : "" };
}

/** The saved invoices of a supplier payment, with their percentage exceptions and voucher numbers. */
export function documentsFromPayment(
  payment: Pick<PaymentForEdit, "documents" | "withholdings">,
  makeKey: () => string
): EditableDocument[] {
  return payment.documents.map((d) => {
    const vat = payment.withholdings.find((w) => w.document_id === d.id && w.tax_type === "vat");
    const islr = payment.withholdings.find((w) => w.document_id === d.id && w.tax_type === "islr");
    return {
      key: makeKey(),
      documentType: d.document_type,
      documentNumber: d.document_number,
      controlNumber: d.control_number,
      issueDate: d.issue_date,
      taxableBase: String(d.taxable_base),
      exemptAmount: d.exempt_amount ? String(d.exempt_amount) : "",
      vatRatePct: String(d.vat_rate_pct),
      vatAmount: String(d.vat_amount),
      totalAmount: String(d.total_amount),
      // The form makes the school pick a concept or "no aplica"; a saved invoice without one had "no aplica".
      islrConceptId: d.islr_concept_id ?? NO_ISLR_CONCEPT,
      isPettyCash: d.is_petty_cash,
      isVatNotItemized: d.is_vat_not_itemized,
      isNonCompliant: d.is_non_compliant,
      vatOverrideOn: !!vat?.is_override,
      vatOverridePct: vat?.is_override ? String(vat.rate_pct) : "",
      islrOverrideOn: !!islr?.is_override,
      islrOverridePct: islr?.is_override ? String(islr.rate_pct) : "",
      overrideReason: vat?.override_reason ?? islr?.override_reason ?? "",
      vatVoucherNumber: vat?.voucher_number ?? vat?.requested_voucher_number ?? "",
      islrVoucherNumber: islr?.voucher_number ?? islr?.requested_voucher_number ?? "",
    };
  });
}

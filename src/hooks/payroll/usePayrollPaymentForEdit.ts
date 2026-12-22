import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toPayrollError } from "@/lib/payroll/withholdings/friendlyPayrollError";
import type { ConceptKind, PayrollCurrency, PayrollPaymentStatus } from "@/lib/payroll/types";
import type { TaxType } from "@/lib/payroll/withholdings/types";

export interface PaymentForEdit {
  id: string;
  status: PayrollPaymentStatus;
  currency: PayrollCurrency;
  exchange_rate: number;
  payment_method_id: string | null;
  payment_date: string | null;
  payment_reference: string | null;
  notes: string | null;
  items: {
    id: string;
    concept_id: string | null;
    concept_kind: ConceptKind;
    description: string;
    amount: number;
    /** Exact bolívares of the line; null on lines saved before it existed. */
    amount_ves: number | null;
    receipt_text: string | null;
    unpaid_hours: number | null;
    withholding_id: string | null;
    contribution_id: string | null;
  }[];
  documents: {
    id: string;
    document_type: "invoice" | "debit_note";
    document_number: string;
    control_number: string;
    issue_date: string;
    taxable_base: number;
    exempt_amount: number;
    vat_rate_pct: number;
    vat_amount: number;
    total_amount: number;
    islr_concept_id: string | null;
    is_petty_cash: boolean;
    is_vat_not_itemized: boolean;
    is_non_compliant: boolean;
  }[];
  withholdings: {
    id: string;
    document_id: string | null;
    tax_type: TaxType;
    status: string;
    rate_pct: number;
    is_override: boolean;
    override_reason: string | null;
    voucher_number: string | null;
    requested_voucher_number: string | null;
  }[];
}

/** Everything a payment was saved with, to open it again in its form. */
export function usePayrollPaymentForEdit(paymentId: string | null | undefined) {
  return useQuery({
    queryKey: ["payroll-payment-edit", paymentId],
    enabled: !!paymentId,
    // Always read it fresh: it's about to be overwritten.
    staleTime: 0,
    queryFn: async (): Promise<PaymentForEdit> => {
      const { data, error } = await supabase
        .from("payroll_payments")
        .select(
          "id, status, currency, exchange_rate, payment_method_id, payment_date, payment_reference, notes, " +
            "payroll_payment_items(id, concept_id, concept_kind, description, amount, amount_ves, receipt_text, unpaid_hours, withholding_id, contribution_id, created_at), " +
            "payroll_purchase_documents(id, document_type, document_number, control_number, issue_date, taxable_base, exempt_amount, vat_rate_pct, vat_amount, total_amount, islr_concept_id, is_petty_cash, is_vat_not_itemized, is_non_compliant, created_at), " +
            "payroll_withholdings!payroll_withholdings_payment_id_fkey(id, document_id, tax_type, status, rate_pct, is_override, override_reason, voucher_number, requested_voucher_number)"
        )
        .eq("id", paymentId as string)
        .single();
      if (error) throw toPayrollError(error);

      type Raw = Omit<PaymentForEdit, "items" | "documents" | "withholdings"> & {
        payroll_payment_items: (PaymentForEdit["items"][number] & { created_at: string })[] | null;
        payroll_purchase_documents: (PaymentForEdit["documents"][number] & { created_at: string })[] | null;
        payroll_withholdings: PaymentForEdit["withholdings"] | null;
      };
      const raw = data as unknown as Raw;
      const byCreation = <T extends { created_at: string; id: string }>(a: T, b: T) =>
        a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);
      const num = (v: unknown) => Number(v) || 0;
      return {
        id: raw.id,
        status: raw.status,
        currency: raw.currency,
        exchange_rate: num(raw.exchange_rate),
        payment_method_id: raw.payment_method_id,
        payment_date: raw.payment_date,
        payment_reference: raw.payment_reference,
        notes: raw.notes,
        items: [...(raw.payroll_payment_items ?? [])].sort(byCreation).map((i) => ({
          ...i,
          amount: num(i.amount),
          amount_ves: i.amount_ves == null ? null : num(i.amount_ves),
          unpaid_hours: i.unpaid_hours == null ? null : num(i.unpaid_hours),
        })),
        documents: [...(raw.payroll_purchase_documents ?? [])].sort(byCreation).map((d) => ({
          ...d,
          taxable_base: num(d.taxable_base),
          exempt_amount: num(d.exempt_amount),
          vat_rate_pct: num(d.vat_rate_pct),
          vat_amount: num(d.vat_amount),
          total_amount: num(d.total_amount),
        })),
        withholdings: (raw.payroll_withholdings ?? []).map((w) => ({ ...w, rate_pct: num(w.rate_pct) })),
      };
    },
  });
}

/** Whether a payment can be edited or deleted: not once a withholding was declared or remitted. */
export function isPaymentLocked(payment: Pick<PaymentForEdit, "withholdings"> | null | undefined): boolean {
  return !!payment?.withholdings.some((w) => w.status === "declared" || w.status === "remitted");
}

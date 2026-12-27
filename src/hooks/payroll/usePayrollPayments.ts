import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import type { PageOf } from "@/lib/schoolPeople";
import { getCurrentUserId } from "@/lib/currentUser";
import type { Json } from "@/integrations/supabase/types";
import { toPayrollError } from "@/lib/payroll/withholdings/friendlyPayrollError";
import { salaryReceiptPdfBase64 } from "@/lib/payroll/generateSalaryReceiptPdf";
import { fetchSalaryReceipt } from "@/hooks/payroll/fetchSalaryReceipt";
import type { DraftContribution, DraftDocument, DraftItem, DraftWithholding } from "@/lib/payroll/withholdings/buildPaymentDraft";
import type { PaymentRegime } from "@/lib/payroll/withholdings/types";
import type {
  PayrollCategory,
  PayrollCurrency,
  PayrollMethodType,
  PayrollPaymentStatus,
} from "@/lib/payroll/types";

export type ReceiptSkipReason = "no-email" | "error";

export interface PayrollPaymentFilters {
  periodId?: string;
  status?: string;
}

export interface RegisterPaymentInput {
  period_id: string;
  beneficiary_id: string;
  payment_kind?: PaymentRegime;
  currency: PayrollCurrency;
  exchange_rate: number;
  payment_method_id?: string | null;
  payment_date?: string | null;
  notes?: string | null;
  items: DraftItem[];
  documents?: DraftDocument[];
  withholdings?: DraftWithholding[];
  contributions?: DraftContribution[];
  /** Earlier payments of the month summed by a discounting salary payment. */
  month_base_payment_ids?: string[] | null;
}

/** What an edit sends: the same as registering, plus the reference and date of a paid payment. */
export interface EditPaymentInput
  extends Omit<RegisterPaymentInput, "period_id" | "beneficiary_id" | "payment_kind" | "payment_date"> {
  payment_reference?: string | null;
  payment_date?: string | null;
}

/** Payment row with the embedded beneficiary / period / method used by the tables. */
export interface PayrollPaymentRow {
  id: string;
  school_id: string;
  period_id: string;
  beneficiary_id: string;
  payment_kind: PaymentRegime;
  status: PayrollPaymentStatus;
  currency: PayrollCurrency;
  exchange_rate: number;
  gross_amount: number;
  deductions_amount: number;
  net_amount: number;
  net_amount_ves: number;
  payment_method_id: string | null;
  payment_date: string | null;
  payment_reference: string | null;
  notes: string | null;
  created_at: string;
  payroll_beneficiaries: {
    id: string;
    full_name: string;
    document_id: string | null;
    tax_id: string | null;
    category: PayrollCategory;
  } | null;
  payroll_periods: { id: string; name: string; period_type: string } | null;
  payroll_payment_methods: {
    id: string;
    method_type: PayrollMethodType;
    label: string | null;
  } | null;
  payroll_purchase_documents: { document_number: string }[] | null;
}

const KEY = "payroll-payments";
const SELECT =
  "*, payroll_beneficiaries(id, full_name, document_id, tax_id, category), " +
  "payroll_periods(id, name, period_type), " +
  "payroll_payment_methods(id, method_type, label), " +
  "payroll_purchase_documents(document_number)";

/** One payment with what the tables show, read when it is about to be edited or deleted elsewhere. */
export function usePayrollPaymentRow(paymentId: string | null | undefined) {
  return useQuery({
    queryKey: [KEY, "row", paymentId],
    enabled: !!paymentId,
    staleTime: 0,
    queryFn: async (): Promise<PayrollPaymentRow> => {
      const { data, error } = await supabase.from("payroll_payments").select(SELECT).eq("id", paymentId as string).single();
      if (error) throw toPayrollError(error);
      return data as unknown as PayrollPaymentRow;
    },
  });
}

export function usePayrollPayments(
  schoolId: string | null | undefined,
  filters: PayrollPaymentFilters = {}
) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: [KEY, schoolId, filters.periodId ?? "all", filters.status ?? "all"],
    enabled: !!schoolId,
    queryFn: async (): Promise<PayrollPaymentRow[]> => {
      return fetchAllRows<PayrollPaymentRow>((from, to) => {
        let q = supabase
          .from("payroll_payments")
          .select(SELECT)
          .eq("school_id", schoolId as string);
        if (filters.periodId) q = q.eq("period_id", filters.periodId);
        if (filters.status) q = q.eq("status", filters.status);
        return q
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to) as unknown as PageOf<PayrollPaymentRow>;
      });
    },
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: [KEY, schoolId] });
    qc.invalidateQueries({ queryKey: ["payroll-withholdings", schoolId] });
    qc.invalidateQueries({ queryKey: ["payroll-month-payments"] });
  };

  // Saved in one transaction: a failure can't leave a payment without its lines or withholdings.
  const registerPayment = useMutation({
    mutationFn: async (input: RegisterPaymentInput): Promise<string> => {
      if (!schoolId) throw new Error("Colegio no resuelto");
      const { data, error } = await supabase.rpc("register_payroll_payment_with_withholdings", {
        _payload: { ...input, school_id: schoolId } as unknown as Json,
      });
      if (error) throw toPayrollError(error);
      return data as string;
    },
    onSuccess: invalidate,
  });

  const approvePayment = useMutation({
    mutationFn: async (paymentId: string) => {
      if (!schoolId) throw new Error("Colegio no resuelto");
      const actorId = await getCurrentUserId();
      const { error } = await supabase
        .from("payroll_payments")
        .update({ status: "approved", approved_by: actorId, approved_at: new Date().toISOString() })
        .eq("id", paymentId)
        .eq("status", "draft");
      if (error) throw toPayrollError(error);
      await supabase
        .from("payroll_audit_log")
        .insert({ school_id: schoolId, payment_id: paymentId, action: "approved", actor_id: actorId, detail: {} });
    },
    onSuccess: invalidate,
  });

  // Paying no longer emails the receipt: the school checks it and sends it with sendReceipt.
  const markPaid = useMutation({
    mutationFn: async ({
      paymentId,
      reference,
      paymentDate,
    }: {
      paymentId: string;
      /** Bank reference of the transfer; required to mark the payment paid. */
      reference: string;
      paymentDate?: string;
    }) => {
      if (!schoolId) throw new Error("Colegio no resuelto");
      const { error } = await supabase.rpc("mark_payroll_payment_paid", {
        _payment_id: paymentId,
        _reference: reference,
        _payment_date: paymentDate,
      });
      if (error) throw toPayrollError(error);
    },
    onSuccess: invalidate,
  });

  // Emails the receipt of a paid payment, when the school decides. The function answers
  // emailSent: false (not an error) when the beneficiary has no email.
  const sendReceipt = useMutation({
    mutationFn: async (paymentId: string): Promise<{ emailSent: boolean; reason: ReceiptSkipReason | null }> => {
      // Salaries go with the payslip PDF attached, built here with the same code as the download.
      let pdfBase64: string | null = null;
      try {
        const salary = await fetchSalaryReceipt(paymentId);
        if (salary) pdfBase64 = salaryReceiptPdfBase64(salary);
      } catch {
        pdfBase64 = null;
      }
      const { data, error } = await supabase.functions.invoke("send-payroll-receipt", {
        body: { payment_id: paymentId, ...(pdfBase64 ? { pdf_base64: pdfBase64 } : {}) },
      });
      if (error) return { emailSent: false, reason: "error" };
      if (data?.emailSent === true) return { emailSent: true, reason: null };
      return { emailSent: false, reason: data?.reason === "beneficiary-without-email" ? "no-email" : "error" };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payroll-email-log"] }),
  });

  const voidPayment = useMutation({
    mutationFn: async ({ paymentId, reason }: { paymentId: string; reason: string }) => {
      if (!schoolId) throw new Error("Colegio no resuelto");
      const { error } = await supabase.rpc("void_payroll_payment", {
        _payment_id: paymentId,
        _reason: reason,
      });
      if (error) throw toPayrollError(error);
    },
    onSuccess: invalidate,
  });

  // Replaces the payment's lines, invoices and withholdings in one transaction. A paid payment stays
  // paid, with the voucher numbers, reference and date given; no receipt email is sent.
  const editPayment = useMutation({
    mutationFn: async ({ paymentId, input }: { paymentId: string; input: EditPaymentInput }) => {
      if (!schoolId) throw new Error("Colegio no resuelto");
      const { error } = await supabase.rpc("edit_payroll_payment", {
        _payment_id: paymentId,
        _payload: input as unknown as Json,
      });
      if (error) throw toPayrollError(error);
    },
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ["payroll-payment-edit"] });
      qc.invalidateQueries({ queryKey: ["payroll-payment-items"] });
    },
  });

  // Deleted for good, withholdings and vouchers included; the database asks for the same "ELIMINAR".
  const deletePayment = useMutation({
    mutationFn: async ({ paymentId, confirmation }: { paymentId: string; confirmation: string }) => {
      if (!schoolId) throw new Error("Colegio no resuelto");
      const { error } = await supabase.rpc("delete_payroll_payment", {
        _payment_id: paymentId,
        _confirmation: confirmation,
      });
      if (error) throw toPayrollError(error);
    },
    onSuccess: invalidate,
  });

  return {
    payments: query.data ?? [],
    isLoading: query.isLoading,
    registerPayment,
    approvePayment,
    markPaid,
    sendReceipt,
    voidPayment,
    editPayment,
    deletePayment,
  };
}

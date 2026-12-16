import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { TakenVoucherNumbers } from "@/lib/payroll/withholdings/voucherNumbers";
import type { TaxType } from "@/lib/payroll/withholdings/types";

/**
 * Voucher numbers the school can't use again, per tax: the ones already issued (voided included,
 * a voided number is never reused) and the ones set aside on unpaid payments.
 */
export function usePayrollTakenVoucherNumbers(
  schoolId: string | null | undefined,
  enabled = true,
  /** A payment being edited: its own numbers are free for it. */
  exceptPaymentId?: string | null
) {
  return useQuery({
    // Under the withholdings key, so paying or voiding a payment refreshes it.
    queryKey: ["payroll-withholdings", schoolId, "taken-voucher-numbers", exceptPaymentId ?? null],
    enabled: !!schoolId && enabled,
    queryFn: async (): Promise<TakenVoucherNumbers> => {
      const { data, error } = await supabase
        .from("payroll_withholdings")
        .select("payment_id, tax_type, status, voucher_number, requested_voucher_number")
        .eq("school_id", schoolId as string)
        .or("voucher_number.not.is.null,requested_voucher_number.not.is.null");
      if (error) throw error;
      const taken: Record<TaxType, Set<string>> = { vat: new Set(), islr: new Set() };
      for (const row of (data ?? []) as {
        payment_id: string;
        tax_type: TaxType;
        status: string;
        voucher_number: string | null;
        requested_voucher_number: string | null;
      }[]) {
        if (exceptPaymentId && row.payment_id === exceptPaymentId) continue;
        if (row.voucher_number) taken[row.tax_type]?.add(row.voucher_number);
        if (row.status === "calculated" && row.requested_voucher_number) taken[row.tax_type]?.add(row.requested_voucher_number);
      }
      return taken;
    },
  });
}

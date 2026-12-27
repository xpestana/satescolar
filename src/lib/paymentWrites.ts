import { supabase } from "@/integrations/supabase/client";
import { reversalWrites, type CoveredItem, type LedgerBalance } from "@/lib/paymentBalances";
import type { PaymentPayload } from "@/lib/paymentPayload";
import { callRpc } from "@/lib/rpc";

/**
 * Saves a payment in one transaction: header, lines, methods, balances, surplus and waived fees, or
 * nothing at all. With `paymentId` it replaces the content of that payment. Returns its id.
 */
export async function savePayment(
  schoolId: string,
  payload: PaymentPayload,
  paymentId: string | null = null,
): Promise<string> {
  const { data, error } = await callRpc<string>("save_payment", {
    _school_id: schoolId,
    _payment_id: paymentId,
    _payload: payload,
  });
  if (error) throw error;
  if (!data) throw new Error("No se pudo guardar el pago");
  return data;
}

const BALANCE_COLUMNS =
  "id, school_id, school_year_id, student_id, plan_concept_id, currency, original_amount, exchange_rate_snapshot, total_amount, paid_amount, balance";

/** The current balances of the given fees (students × plan concepts) in a school year. */
export async function fetchBalances(
  scope: { schoolId: string; schoolYearId: string },
  studentIds: readonly string[],
  planConceptIds: readonly string[],
): Promise<LedgerBalance[]> {
  if (studentIds.length === 0 || planConceptIds.length === 0) return [];
  const { data, error } = await supabase
    .from("student_concept_balances")
    .select(BALANCE_COLUMNS)
    .eq("school_id", scope.schoolId)
    .eq("school_year_id", scope.schoolYearId)
    .in("student_id", [...new Set(studentIds)])
    .in("plan_concept_id", [...new Set(planConceptIds)]);
  if (error) throw error;
  return (data ?? []) as LedgerBalance[];
}

interface PaymentToReverse {
  school_id: string;
  school_year_id: string;
  student_id: string | null;
  payment_items: CoveredItem[];
}

/** Voids or deletes a payment and gives its fees back, in one transaction. */
async function reversePayment(paymentId: string, options: { reason?: string; remove: boolean }): Promise<void> {
  // Read now, not from the screen: somebody may have changed the payment since it was opened
  const { data, error } = await supabase
    .from("payments")
    .select(
      "school_id, school_year_id, student_id, payment_items(student_id, plan_concept_id, amount_ves, discount_amount_ves)",
    )
    .eq("id", paymentId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Pago no encontrado");

  const payment = data as unknown as PaymentToReverse;
  const items = payment.payment_items;
  const studentIds = items.map((i) => i.student_id ?? payment.student_id).filter((id): id is string => !!id);
  const balances = await fetchBalances(
    { schoolId: payment.school_id, schoolYearId: payment.school_year_id },
    studentIds,
    items.map((i) => i.plan_concept_id),
  );

  const { error: writeError } = await callRpc("reverse_payment", {
    _payment_id: paymentId,
    _balances: reversalWrites(balances, items, payment.student_id),
    _reason: options.reason ?? null,
    _delete: options.remove,
  });
  if (writeError) throw writeError;
}

/** The payment stays on record as voided. */
export const voidPayment = (paymentId: string, reason: string) =>
  reversePayment(paymentId, { reason: reason.trim(), remove: false });

/** The payment disappears with its lines. */
export const deletePayment = (paymentId: string) => reversePayment(paymentId, { remove: true });

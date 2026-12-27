import { supabase } from "@/integrations/supabase/client";
import {
  computeExonerationSettlement,
  type ExonerableBalance,
} from "@/lib/conceptExonerationMath";
import { exonerateBalance, toBalanceWrite, type BalanceWrite } from "@/lib/paymentBalances";
import { callRpc } from "@/lib/rpc";

/**
 * Exoneración de una cuota: el colegio decide que el estudiante NO va a pagar ese concepto.
 * Se marca al registrar el pago (junto al descuento) y cierra el saldo de la cuota sin
 * generar ingreso.
 *
 * Diferencia con el descuento ad-hoc: el descuento rebaja lo que se cobra en esa factura;
 * la exoneración perdona el pendiente completo y no cuelga de una línea de pago.
 *
 * La aritmética (pendiente en moneda original, revaluación a la tasa del día) vive en
 * `conceptExonerationMath.ts`; aquí solo el acceso a datos.
 */

export {
  exonerableRemainingOriginal,
  exonerablePendingVes,
  exonerableTotalOriginal,
  type ExonerableBalance,
} from "@/lib/conceptExonerationMath";

export interface ConceptExoneration {
  id: string;
  school_id: string;
  school_year_id: string;
  student_id: string;
  balance_id: string;
  plan_concept_id: string;
  payment_id: string | null;
  amount_ves: number;
  original_amount: number | null;
  currency: string;
  exchange_rate: number;
  reason: string;
  created_by: string | null;
  created_at: string;
  reverted_at: string | null;
  reverted_by: string | null;
}

/** Lo que exonera una cuota, tal como se captura en la UI antes de guardarse. */
export interface ExonerationDraft {
  reason: string;
}

/** Una exoneración como la reciben `save_payment` y `exonerate_concepts`. */
export interface ConceptExonerationInput {
  balance_id: string;
  amount_ves: number;
  original_amount: number | null;
  currency: string;
  exchange_rate: number;
  reason: string;
}

/**
 * Las cuotas marcadas como exoneradas y cómo queda el saldo de cada una.
 * El ledger conserva `paid_amount + balance = total_amount`: lo exonerado se suma a
 * `paid_amount` (no es dinero — el dashboard y el estado de cuenta lo restan de lo cobrado).
 * Con `getRate` la fila se revalúa a la tasa del día, igual que hace un cobro, para que exonerar y
 * cobrar la misma cuota queden registrados en los mismos bolívares.
 */
export function buildConceptExonerations(
  drafts: Record<string, ExonerationDraft>,
  balances: readonly ExonerableBalance[],
  getRate: (currency: string) => number,
): { exonerations: ConceptExonerationInput[]; balances: BalanceWrite[] } {
  const byId = new Map(balances.map((b) => [b.id, b]));
  const exonerations: ConceptExonerationInput[] = [];
  const writes: BalanceWrite[] = [];
  for (const [balanceId, draft] of Object.entries(drafts)) {
    const balance = byId.get(balanceId);
    if (!balance) continue;
    const reason = draft.reason.trim();
    if (!reason) throw new Error("El motivo de la exoneración es obligatorio");
    const currency = balance.currency || "VES";
    const currentRate = getRate(currency);
    const { rate, pendingOriginal, pendingVes } = computeExonerationSettlement(balance, currentRate);
    if (pendingVes <= 0) throw new Error("Esta cuota no tiene saldo pendiente por exonerar");
    exonerations.push({
      balance_id: balanceId,
      amount_ves: parseFloat(pendingVes.toFixed(2)),
      original_amount: currency === "VES" ? null : parseFloat(pendingOriginal.toFixed(4)),
      currency,
      exchange_rate: rate,
      reason,
    });
    writes.push(toBalanceWrite(balance, exonerateBalance(balance, currentRate)));
  }
  return { exonerations, balances: writes };
}

/** Exonera cuotas sin cobrar nada: no hay factura. Se guardan todas o ninguna. */
export async function exonerateConcepts(
  schoolId: string,
  waived: { exonerations: ConceptExonerationInput[]; balances: BalanceWrite[] },
): Promise<void> {
  const { error } = await callRpc("exonerate_concepts", {
    _school_id: schoolId,
    _exonerations: waived.exonerations,
    _balances: waived.balances,
  });
  if (error) throw error;
}

/**
 * Deshace una exoneración: devuelve el pendiente exonerado a la cuota. La fila no se borra,
 * se marca `reverted_at`/`reverted_by` para conservar la auditoría.
 * `amount_ves` y el `total_amount` del balance quedaron escritos en la misma tasa al exonerar,
 * así que el pendiente restaurado es exacto.
 */
export async function revertConceptExoneration(params: {
  exoneration: ConceptExoneration;
  balance: ExonerableBalance;
  userId?: string | null;
}): Promise<void> {
  const { exoneration, balance, userId = null } = params;
  const restored = Number(exoneration.amount_ves) || 0;
  const newPaid = Math.max(0, (Number(balance.paid_amount) || 0) - restored);
  const total = Number(balance.total_amount) || 0;
  const newBalance = parseFloat(Math.max(0, total - newPaid).toFixed(2));

  const { error: balErr } = await supabase.from("student_concept_balances").update({
    paid_amount: parseFloat(newPaid.toFixed(2)),
    balance: newBalance,
    status: newPaid <= 0 ? "pending" : (newBalance <= 0 ? "paid" : "partial"),
  }).eq("id", balance.id);
  if (balErr) throw balErr;

  const { error: exErr } = await supabase.from("concept_exonerations").update({
    reverted_at: new Date().toISOString(),
    reverted_by: userId,
  }).eq("id", exoneration.id);
  if (exErr) throw exErr;
}

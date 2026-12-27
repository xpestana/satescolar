import {
  itemCoverageOriginal,
  itemCoverageVes,
  type DiscountComputation,
  ZERO_DISCOUNT,
} from "@/lib/paymentItemDiscount";
import { computeExonerationSettlement, type ExonerableBalance } from "@/lib/conceptExonerationMath";

/**
 * How a payment moves the balance of each fee (`student_concept_balances`): charging, editing,
 * voiding, deleting and waiving. Pure arithmetic; the database writes the result in one
 * transaction (`paymentWrites.ts`).
 *
 * The pending amount is tracked in the fee's ORIGINAL currency (balance / exchange_rate_snapshot),
 * so installments paid at different rates settle exactly (25$ + 50$ = 75$).
 */

/** Exchange-rate residuals up to this many bolívares are absorbed when a fee is charged. */
export const EXCHANGE_RATE_TOLERANCE_VES = 1.0;

export type LedgerBalance = ExonerableBalance;

/** The state a balance is left in. */
export interface BalanceState {
  paid_amount: number;
  balance: number;
  status: string;
  /** Missing: they keep the value they had. */
  total_amount?: number;
  exchange_rate_snapshot?: number;
  last_payment_date?: string;
}

/** What the database receives: the new state, and the values it was computed from. */
export interface BalanceWrite extends BalanceState {
  id: string;
  expected_paid: number;
  expected_balance: number;
}

export interface CoveredItem {
  student_id?: string | null;
  plan_concept_id: string;
  amount_ves?: number | null;
  original_amount?: number | null;
  discount_amount_ves?: number | null;
  discount_original_amount?: number | null;
}

const num = (value: unknown) => Number(value) || 0;
const round2 = (value: number) => parseFloat(value.toFixed(2));
const currencyOf = (balance: LedgerBalance) => balance.currency || "VES";

/** `loaded` is the balance as it was read, before any change. */
export function toBalanceWrite(loaded: LedgerBalance, state: BalanceState): BalanceWrite {
  return { id: loaded.id, expected_paid: num(loaded.paid_amount), expected_balance: num(loaded.balance), ...state };
}

/** Charges cash (plus an ad-hoc discount) to a fee, revaluing it to today's rate. */
export function chargeBalance(
  balance: LedgerBalance,
  charge: { amountVes: number; discount?: DiscountComputation; rate: number; date: string },
): BalanceState {
  const isVes = currencyOf(balance) === "VES";
  const { amountVes, rate, date, discount = ZERO_DISCOUNT } = charge;
  const pending = isVes ? num(balance.balance) : num(balance.balance) / (num(balance.exchange_rate_snapshot) || rate || 1);
  const paid = isVes ? amountVes : amountVes / (rate || 1);
  // In the original currency, so converting back does not add a rounding error
  const discounted = isVes ? discount.discountVes : discount.discountOriginal;
  const tolerance = isVes ? EXCHANGE_RATE_TOLERANCE_VES : EXCHANGE_RATE_TOLERANCE_VES / (rate || 1);

  let remaining = pending - paid - discounted;
  if (remaining > 0 && remaining <= tolerance) remaining = 0;
  remaining = Math.max(0, remaining);

  const total = isVes ? num(balance.total_amount) : num(balance.original_amount) * rate;
  const newBalance = round2(isVes ? remaining : remaining * rate);
  return {
    exchange_rate_snapshot: rate,
    total_amount: total,
    paid_amount: round2(total - newBalance),
    balance: newBalance,
    status: newBalance <= 0 ? "paid" : "partial",
    last_payment_date: date,
  };
}

const statusAfterRelease = (paid: number, balance: number) =>
  paid <= 0 ? "pending" : balance <= 0 ? "paid" : "partial";

/** Gives back what a voided or deleted payment covered: cash + ad-hoc discount, in bolívares. */
export function releaseCoverage(balance: LedgerBalance, item: CoveredItem): BalanceState {
  const paid = Math.max(0, num(balance.paid_amount) - itemCoverageVes(item));
  const pending = Math.max(0, num(balance.total_amount) - paid);
  return { paid_amount: paid, balance: pending, status: statusAfterRelease(paid, pending) };
}

/** Gives back a line before editing its payment, in the fee's original currency. */
export function reopenForEdit(balance: LedgerBalance, item: CoveredItem): BalanceState {
  const isVes = currencyOf(balance) === "VES";
  const rate = num(balance.exchange_rate_snapshot) || 1;
  const covered = isVes ? itemCoverageVes(item) : itemCoverageOriginal(item, rate);
  let remaining = (isVes ? num(balance.balance) : num(balance.balance) / rate) + covered;
  if (!isVes && balance.original_amount != null) remaining = Math.min(remaining, Number(balance.original_amount));

  const total = isVes ? num(balance.total_amount) : num(balance.original_amount) * rate;
  const newBalance = round2(isVes ? remaining : remaining * rate);
  const newPaid = round2(Math.max(0, total - newBalance));
  return {
    total_amount: total,
    paid_amount: newPaid,
    balance: newBalance,
    status: statusAfterRelease(newPaid, newBalance),
  };
}

/** Closes a waived fee: the total is revalued and `paid_amount` absorbs it. */
export function exonerateBalance(balance: LedgerBalance, currentRate?: number | null): BalanceState {
  const { rate, newTotalVes } = computeExonerationSettlement(balance, currentRate);
  return {
    exchange_rate_snapshot: rate,
    total_amount: newTotalVes,
    paid_amount: newTotalVes,
    balance: 0,
    status: "exonerated",
  };
}

const feeKey = (studentId: unknown, planConceptId: unknown) => `${studentId}:${planConceptId}`;

/**
 * Applies `release` to the balance of each line, one after another: two lines of the same fee add
 * up. Lines whose balance no longer exists are skipped.
 */
export function releaseItems<T extends LedgerBalance>(
  balances: readonly T[],
  items: readonly CoveredItem[],
  fallbackStudentId: string | null,
  release: (balance: LedgerBalance, item: CoveredItem) => BalanceState,
): Map<string, { loaded: T; state: BalanceState }> {
  const byFee = new Map(balances.map((b) => [feeKey(b.student_id, b.plan_concept_id), b]));
  const result = new Map<string, { loaded: T; state: BalanceState }>();
  for (const item of items) {
    const loaded = byFee.get(feeKey(item.student_id ?? fallbackStudentId, item.plan_concept_id));
    if (!loaded) continue;
    const current = { ...loaded, ...result.get(loaded.id)?.state };
    result.set(loaded.id, { loaded, state: release(current, item) });
  }
  return result;
}

/** The balances after voiding or deleting a payment with these lines. */
export function reversalWrites(
  balances: readonly LedgerBalance[],
  items: readonly CoveredItem[],
  fallbackStudentId: string | null,
): BalanceWrite[] {
  return [...releaseItems(balances, items, fallbackStudentId, releaseCoverage).values()].map(({ loaded, state }) =>
    toBalanceWrite(loaded, state));
}

export type ConceptCharge = { balanceId: string } & Parameters<typeof chargeBalance>[1];

/** The balances after editing a payment: its old lines are given back, then the new ones charged. */
export function editWrites(
  balances: readonly LedgerBalance[],
  oldItems: readonly CoveredItem[],
  charges: readonly ConceptCharge[],
): BalanceWrite[] {
  const states = releaseItems(balances, oldItems, null, reopenForEdit);
  const byId = new Map(balances.map((b) => [b.id, b]));
  for (const { balanceId, ...charge } of charges) {
    const loaded = byId.get(balanceId);
    if (!loaded) throw new Error("Una de las cuotas ya no existe. Cierre la ventana y vuelva a abrirla.");
    const current = { ...loaded, ...states.get(balanceId)?.state };
    states.set(balanceId, { loaded, state: { ...states.get(balanceId)?.state, ...chargeBalance(current, charge) } });
  }
  return [...states.values()].map(({ loaded, state }) => toBalanceWrite(loaded, state));
}

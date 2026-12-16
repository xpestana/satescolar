/**
 * Showing the payment screens in bolívares or in dollars.
 *
 * Fees are set in USD (or EUR) and charged in bolívares at the BCV rate of the day; each invoice
 * keeps that rate in `payments.concept_rates` ({"USD": 156.37}). So:
 * - What was COLLECTED or PAID is shown in USD at the rate of the day it happened (never today's).
 * - What is still OWED is shown in its real dollars; in bolívares, at today's rate, which is what
 *   the family would pay today. The ledger keeps the pending amount in bolívares at the rate of the
 *   fee's last movement, so adding those up mixed old rates.
 *
 * The choice (USD or Bs) is remembered per school in localStorage and shared by every payment
 * screen, like the school-year choice.
 */

export type DisplayCurrency = "VES" | "USD";

const STORAGE_PREFIX = "payments-display-currency:";
export const DISPLAY_CURRENCY_EVENT = "payments-display-currency-changed";

const keyFor = (schoolId: string) => `${STORAGE_PREFIX}${schoolId}`;

export function readDisplayCurrency(schoolId: string | null | undefined): DisplayCurrency {
  if (!schoolId) return "VES";
  try {
    return localStorage.getItem(keyFor(schoolId)) === "USD" ? "USD" : "VES";
  } catch {
    return "VES";
  }
}

export function writeDisplayCurrency(schoolId: string, currency: DisplayCurrency): void {
  if (!schoolId) return;
  try {
    if (currency === "USD") localStorage.setItem(keyFor(schoolId), "USD");
    else localStorage.removeItem(keyFor(schoolId));
  } catch {
    /* storage unavailable: the choice lasts only until the page reloads */
  }
  try {
    window.dispatchEvent(new CustomEvent(DISPLAY_CURRENCY_EVENT));
  } catch {
    /* no window (tests without DOM) */
  }
}

/** Label next to an amount: "VES" or "USD". */
export const CURRENCY_LABEL: Record<DisplayCurrency, string> = { VES: "VES", USD: "USD" };

export function formatNumber(value: number): string {
  const n = Number.isFinite(value) ? value : 0;
  return n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "1.234,56 VES" / "12,30 USD"; "—" when the amount is unknown (no rate). */
export function formatAmount(value: number | null | undefined, currency: DisplayCurrency): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${formatNumber(value)} ${CURRENCY_LABEL[currency]}`;
}

/** BCV rate with all its decimals trimmed to what people read: "156,37". */
export function formatRate(rate: number | null | undefined): string {
  if (!rate || !Number.isFinite(rate)) return "—";
  return rate.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

const positive = (value: unknown): number | null => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** USD rate an invoice was charged at (from `payments.concept_rates`), or null when unknown. */
export function paymentUsdRate(conceptRates: unknown): number | null {
  if (!conceptRates || typeof conceptRates !== "object") return null;
  return positive((conceptRates as Record<string, unknown>).USD);
}

export interface PaymentRateSource {
  concept_rates?: unknown;
  /** Calculated for old invoices that never kept their rate (migration 20261216140000). */
  usd_rate_estimated?: number | null;
}

export interface PaymentRate {
  rate: number | null;
  /** True when the rate was calculated afterwards, not frozen by the invoice. */
  estimated: boolean;
}

/** The USD rate of an invoice: the one it froze, else the calculated one for old invoices. */
export function invoiceUsdRate(p: PaymentRateSource | null | undefined): PaymentRate {
  const stored = paymentUsdRate(p?.concept_rates);
  if (stored !== null) return { rate: stored, estimated: false };
  const estimated = positive(p?.usd_rate_estimated);
  return { rate: estimated, estimated: estimated !== null };
}

/** Bolívares → dollars at a rate; null when there is no rate. */
export function vesToUsd(ves: number, rate: number | null | undefined): number | null {
  const r = positive(rate);
  if (r === null) return null;
  return round2((Number(ves) || 0) / r);
}

/** The amount in the chosen currency: bolívares as they are, or dollars at `usdRate`. */
export function inCurrency(ves: number, usdRate: number | null | undefined, currency: DisplayCurrency): number | null {
  return currency === "VES" ? Number(ves) || 0 : vesToUsd(ves, usdRate);
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Today's official rates to bolívares, by currency (USD, EUR). */
export type TodayRates = Partial<Record<string, number>>;

/** A row of `student_concept_balances`. */
export interface BalanceLike {
  currency?: string | null;
  balance?: number | null;
  paid_amount?: number | null;
  total_amount?: number | null;
  original_amount?: number | null;
  exchange_rate_snapshot?: number | null;
}

/** Converts an amount in `from` (VES/USD/EUR) to USD with today's rates; null without a rate. */
function toUsdToday(amount: number, from: string, rates: TodayRates): number | null {
  if (from === "USD") return amount;
  const usd = positive(rates.USD);
  if (usd === null) return null;
  if (from === "VES") return amount / usd;
  const other = positive(rates[from]);
  return other === null ? null : (amount * other) / usd;
}

/** Converts an amount in `from` to bolívares with today's rates; null without a rate. */
function toVesToday(amount: number, from: string, rates: TodayRates): number | null {
  if (from === "VES") return amount;
  const r = positive(rates[from]);
  return r === null ? null : amount * r;
}

export interface BalanceAmounts {
  /** What is still owed, in bolívares at today's rate. */
  pendingVes: number | null;
  /** What is still owed, in its real dollars. */
  pendingUsd: number | null;
  /** What was already covered (paid, discounted or exonerated), in the bolívares it was charged. */
  paidVes: number;
  /** The same in dollars, at the rates it was charged. */
  paidUsd: number | null;
  /** paid + pending. */
  totalVes: number | null;
  totalUsd: number | null;
}

/**
 * One fee of the ledger in both currencies. For a fee in USD/EUR what is owed lives in its own
 * currency as `balance / exchange_rate_snapshot` (how the delinquency RPCs read it too).
 */
export function balanceAmounts(b: BalanceLike, rates: TodayRates): BalanceAmounts {
  const currency = (b.currency || "VES").toUpperCase();
  const balance = Math.max(0, Number(b.balance) || 0);
  const paidVes = Number(b.paid_amount) || 0;
  const snapshot = positive(b.exchange_rate_snapshot);

  if (currency === "VES") {
    const pendingUsd = toUsdToday(balance, "VES", rates);
    const paidUsd = toUsdToday(paidVes, "VES", rates);
    return {
      pendingVes: round2(balance),
      pendingUsd: pendingUsd === null ? null : round2(pendingUsd),
      paidVes: round2(paidVes),
      paidUsd: paidUsd === null ? null : round2(paidUsd),
      totalVes: round2(balance + paidVes),
      totalUsd: pendingUsd === null || paidUsd === null ? null : round2(pendingUsd + paidUsd),
    };
  }

  const remainingOriginal = snapshot === null ? 0 : balance / snapshot;
  const totalOriginal =
    positive(b.original_amount) ?? (snapshot === null ? 0 : (Number(b.total_amount) || 0) / snapshot);
  const paidOriginal = Math.max(0, totalOriginal - remainingOriginal);

  const pendingVes = balance === 0 ? 0 : toVesToday(remainingOriginal, currency, rates);
  const pendingUsd = balance === 0 ? 0 : toUsdToday(remainingOriginal, currency, rates);
  const paidUsd = toUsdToday(paidOriginal, currency, rates);
  return {
    pendingVes: pendingVes === null ? null : round2(pendingVes),
    pendingUsd: pendingUsd === null ? null : round2(pendingUsd),
    paidVes: round2(paidVes),
    paidUsd: paidUsd === null ? null : round2(paidUsd),
    totalVes: pendingVes === null ? null : round2(pendingVes + paidVes),
    totalUsd: pendingUsd === null || paidUsd === null ? null : round2(pendingUsd + paidUsd),
  };
}

/**
 * What a fee still owes, in the chosen currency: real dollars, or bolívares at today's rate.
 * Without today's rate it falls back to the bolívares the ledger kept, so a debt never shows as 0.
 */
export function pendingIn(b: BalanceLike, rates: TodayRates, currency: DisplayCurrency): number {
  const a = balanceAmounts(b, rates);
  if (currency === "USD") return a.pendingUsd ?? 0;
  return a.pendingVes ?? Math.max(0, Number(b.balance) || 0);
}

/** Pending per student (sum of their fees), in the chosen currency. */
export function pendingByStudent(
  balances: Array<BalanceLike & { student_id?: string | null }>,
  rates: TodayRates,
  currency: DisplayCurrency,
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const b of balances) {
    if (!b.student_id) continue;
    map[b.student_id] = round2((map[b.student_id] || 0) + pendingIn(b, rates, currency));
  }
  return map;
}

export interface LedgerAmounts {
  total: number;
  paid: number;
  pending: number;
}

/**
 * One fee of the statement in the chosen currency: what was covered (as charged) plus what is
 * still owed (real dollars, or Bs at today's rate). Without today's rate, the ledger's own values.
 */
export function ledgerRow(b: BalanceLike, rates: TodayRates, currency: DisplayCurrency): LedgerAmounts {
  const a = balanceAmounts(b, rates);
  if (currency === "USD") {
    const paid = a.paidUsd ?? 0;
    const pending = a.pendingUsd ?? 0;
    return { total: round2(paid + pending), paid, pending };
  }
  const pending = a.pendingVes ?? Math.max(0, Number(b.balance) || 0);
  return { total: round2(a.paidVes + pending), paid: a.paidVes, pending };
}

export interface ExonerationLike {
  amount_ves?: number | null;
  original_amount?: number | null;
  currency?: string | null;
}

/** An exoneration in the chosen currency: the dollars of the fee, else its Bs at today's rate. */
export function exonerationIn(e: ExonerationLike, rates: TodayRates, currency: DisplayCurrency): number {
  const ves = Number(e.amount_ves) || 0;
  if (currency === "VES") return ves;
  if ((e.currency || "").toUpperCase() === "USD" && e.original_amount != null) return Number(e.original_amount) || 0;
  return vesToUsd(ves, rates.USD) ?? 0;
}

/**
 * Totals of a statement: charges, paid and pending. Exonerated fees live inside the ledger's
 * paid amount but are not money collected, so they are taken out of "paid" (as before).
 */
export function ledgerSummary(
  balances: BalanceLike[],
  exonerations: ExonerationLike[],
  rates: TodayRates,
  currency: DisplayCurrency,
): LedgerAmounts {
  let total = 0;
  let paid = 0;
  let pending = 0;
  for (const b of balances) {
    const r = ledgerRow(b, rates, currency);
    total += r.total;
    paid += r.paid;
    pending += r.pending;
  }
  const exonerated = exonerations.reduce((s, e) => s + exonerationIn(e, rates, currency), 0);
  return { total: round2(total), paid: round2(Math.max(0, paid - exonerated)), pending: round2(pending) };
}

/** Sum that stays null if any part is unknown, so a total never hides a missing rate. */
export function sumKnown(values: Array<number | null | undefined>): { total: number; missing: number } {
  let total = 0;
  let missing = 0;
  for (const v of values) {
    if (v === null || v === undefined || !Number.isFinite(v)) missing += 1;
    else total += v;
  }
  return { total: round2(total), missing };
}

/** A payroll payment: its currency, the rate it was paid at, and its amounts. */
export interface PayrollPaymentLike {
  currency?: string | null;
  exchange_rate?: number | null;
  net_amount?: number | null;
  net_amount_ves?: number | null;
}

/** USD rate of a payroll payment (paid in dollars at that rate); null for one paid in Bs. */
export function payrollUsdRate(p: PayrollPaymentLike): number | null {
  if ((p.currency || "VES").toUpperCase() !== "USD") return null;
  return positive(p.exchange_rate);
}

/** Net of a payroll payment in the chosen currency; null in USD for one paid in Bs (no rate). */
export function payrollNetIn(p: PayrollPaymentLike, currency: DisplayCurrency): number | null {
  if (currency === "VES") return Number(p.net_amount_ves) || 0;
  if ((p.currency || "VES").toUpperCase() === "USD") return Number(p.net_amount) || 0;
  return null;
}

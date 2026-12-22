// What a typed line of a salary payment is worth, in the payment's currency and in bolívares.
// In a payment in dollars a line can be typed in bolívares (a deduction fixed in Bs, such as the
// SSO): it keeps its exact bolívares and its dollars get 4 decimals, as parafiscales do. Rounding
// it to 2 decimals in dollars and back would turn 16,88 Bs into 0,02 $ = 18,53 Bs.

import { round2, roundVes } from "./calculateNet";
import type { PayrollCurrency, PayrollRounding } from "./types";

/** 4 decimals: small amounts in bolívares must not lose their value in dollars (16,88 Bs ≈ 0,0182 $). */
const round4 = (value: number) => (Number.isFinite(value) ? Math.round((value + Number.EPSILON) * 10000) / 10000 : 0);

/** A line as the form holds it. */
export interface TypedAmount {
  /** In the payment's currency, or in bolívares when `inVes`. */
  amount: number;
  /** Typed in bolívares inside a payment in dollars. */
  inVes: boolean;
}

/** The amount to save: dollars (or bolívares) and, for a line typed in bolívares, its exact bolívares. */
export function lineAmounts(
  typed: TypedAmount,
  currency: PayrollCurrency,
  rate: number,
  rounding: PayrollRounding = "line"
): { amount: number; amount_ves?: number } {
  const amount = Math.max(0, typed.amount || 0);
  if (currency !== "USD" || !typed.inVes) return { amount };
  const ves = roundVes(amount, rounding);
  return { amount: rate > 0 ? round4(ves / rate) : 0, amount_ves: ves };
}

/**
 * How a concept's amount fills a line. A concept in bolívares in a payment in dollars stays in
 * bolívares; one in dollars in a payment in bolívares is converted (bolívares are exact at 2
 * decimals, or 6 when the school rounds only the net). null: there is no dollar rate to convert with.
 */
export function prefillAmount(
  amount: number,
  from: PayrollCurrency,
  to: PayrollCurrency,
  usdToVes: number,
  rounding: PayrollRounding = "line"
): TypedAmount | null {
  if (from === to) return { amount, inVes: false };
  if (from === "VES") return { amount: roundVes(amount, rounding), inVes: true };
  if (!(usdToVes > 0)) return null;
  return { amount: roundVes(amount * usdToVes, rounding), inVes: false };
}

/** Switching a line between dollars and bolívares keeps its value at the payment's rate. */
export function toggleLineCurrency(typed: TypedAmount, rate: number): TypedAmount {
  if (!(rate > 0) || !typed.amount) return { amount: typed.amount, inVes: !typed.inVes };
  return typed.inVes
    ? { amount: round2(typed.amount / rate), inVes: false }
    : { amount: round2(typed.amount * rate), inVes: true };
}

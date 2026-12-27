import type { ConceptExonerationInput } from "@/lib/conceptExonerations";
import type { BalanceWrite, LedgerBalance } from "@/lib/paymentBalances";
import {
  settlesInstallment,
  ZERO_DISCOUNT,
  type AdHocDiscountDraft,
  type DiscountComputation,
} from "@/lib/paymentItemDiscount";

/** The parts of a payment as `save_payment` receives them, shared by the three payment forms. */

export interface PaymentHeader {
  /** Only when it is new. */
  student_id?: string | null;
  family_id?: string | null;
  school_year_id?: string;
  payment_date: string;
  total_amount_ves: number;
  observations: string | null;
  invoice_number: string;
  control_number: string;
  invoice_name: string | null;
  invoice_rif: string | null;
  invoice_phone: string | null;
  invoice_address: string | null;
  concept_rates: Record<string, number> | null;
}

export interface PaymentItemInput {
  plan_concept_id: string;
  student_id: string;
  amount_ves: number;
  original_amount: number;
  discount_amount_ves: number;
  discount_original_amount: number | null;
  discount_type: string;
  discount_value: number;
  discount_reason: string | null;
  is_partial: boolean;
}

/** A payment method as the forms capture it. */
export interface PaymentMethodDraft {
  method: string;
  currency: string;
  amount_original: string;
  exchange_rate: string;
  amount_ves: string;
  reference_code: string;
  bank_name: string;
  payment_date: string;
  details: string;
}

export interface PaymentMethodInput {
  method: string;
  currency: string;
  amount_original: number;
  exchange_rate: number;
  amount_ves: number;
  reference_code: string | null;
  bank_name: string | null;
  payment_date: string;
  details: string | null;
}

export interface FamilyCreditInput {
  family_id: string;
  entry_type: "credit" | "debit";
  amount_ves: number;
  note: string;
}

export interface PaymentPayload {
  payment: PaymentHeader;
  items: PaymentItemInput[];
  methods: PaymentMethodInput[];
  balances: BalanceWrite[];
  exonerations?: ConceptExonerationInput[];
  others: { amount_ves: number; invoice_number: string | null }[];
  credits: FamilyCreditInput[];
  /** Only when changing an existing payment, for its audit log. */
  edit?: { reason: string; expected_updated_at: string; before: unknown; after: unknown };
}

export function buildPaymentHeader(input: {
  paymentDate: string;
  totalVes: number;
  observations: string;
  invoiceNumber: string;
  controlNumber: string;
  invoice: { name: string; rif: string; phone: string; address: string };
  conceptRates: Record<string, number> | null;
}): PaymentHeader {
  return {
    payment_date: input.paymentDate,
    total_amount_ves: input.totalVes,
    observations: input.observations || null,
    invoice_number: input.invoiceNumber.trim(),
    control_number: input.controlNumber.trim(),
    invoice_name: input.invoice.name || null,
    invoice_rif: input.invoice.rif || null,
    invoice_phone: input.invoice.phone || null,
    invoice_address: input.invoice.address || null,
    concept_rates: input.conceptRates,
  };
}

/** One line per selected fee. `selected` is balance id → cash typed for it. */
export function buildPaymentItems<T extends LedgerBalance>(input: {
  selected: Record<string, string>;
  balances: readonly T[];
  drafts: Record<string, AdHocDiscountDraft>;
  discounts: Record<string, DiscountComputation>;
  getRate: (currency: string) => number;
  /** What the fee owes today, in bolívares: decides if the line is a partial payment. */
  pendingVes: (balance: T) => number;
}): PaymentItemInput[] {
  const byId = new Map(input.balances.map((b) => [b.id, b]));
  return Object.entries(input.selected).map(([balanceId, typed]) => {
    const balance = byId.get(balanceId);
    if (!balance) throw new Error("Una de las cuotas ya no existe. Cierre la ventana y vuelva a abrirla.");
    const amount = parseFloat(typed) || 0;
    const currency = balance.currency || "VES";
    const draft = input.drafts[balanceId];
    const discount = input.discounts[balanceId] ?? ZERO_DISCOUNT;
    const hasDiscount = discount.discountVes > 0;
    return {
      plan_concept_id: balance.plan_concept_id,
      student_id: balance.student_id,
      amount_ves: amount,
      // The part settled in the fee's original currency, at the applied rate
      original_amount:
        currency === "VES" ? amount : parseFloat((amount / (input.getRate(currency) || 1)).toFixed(4)),
      // The discount is not cash: it is kept apart and covers the rest of the fee
      discount_amount_ves: discount.discountVes,
      discount_original_amount: currency === "VES" ? null : discount.discountOriginal,
      discount_type: hasDiscount ? draft.type : "none",
      discount_value: hasDiscount ? parseFloat(draft.value) || 0 : 0,
      discount_reason: hasDiscount ? draft.reason.trim() : null,
      is_partial: !settlesInstallment(amount, discount.discountVes, input.pendingVes(balance)),
    };
  });
}

/** The payment methods with an amount. */
export function buildPaymentMethods(drafts: readonly PaymentMethodDraft[], today: string): PaymentMethodInput[] {
  return drafts
    .filter((m) => parseFloat(m.amount_original) > 0)
    .map((m) => ({
      method: m.method,
      currency: m.currency,
      amount_original: parseFloat(m.amount_original) || 0,
      exchange_rate: parseFloat(m.exchange_rate) || 1,
      amount_ves: parseFloat(m.amount_ves) || 0,
      reference_code: m.reference_code || null,
      bank_name: m.bank_name || null,
      payment_date: m.payment_date || today,
      details: m.details || null,
    }));
}

/** What was paid in excess (other income or family credit) and the family credit used. */
export function buildSurplus(input: {
  action: "none" | "otros" | "credit";
  differenceVes: number;
  usedCreditVes: number;
  familyId: string | null;
  invoiceNumber: string;
  observations: string;
}): Pick<PaymentPayload, "others" | "credits"> {
  const invoiceNumber = input.invoiceNumber.trim();
  const surplus = input.differenceVes > 0.01 ? parseFloat(input.differenceVes.toFixed(2)) : 0;
  const credits: FamilyCreditInput[] = [];
  if (input.familyId && input.action === "credit" && surplus > 0) {
    credits.push({
      family_id: input.familyId,
      entry_type: "credit",
      amount_ves: surplus,
      note: input.observations || `Sobrante de factura ${invoiceNumber}`,
    });
  }
  if (input.familyId && input.usedCreditVes > 0.01) {
    credits.push({
      family_id: input.familyId,
      entry_type: "debit",
      amount_ves: parseFloat(input.usedCreditVes.toFixed(2)),
      note: `Aplicado a factura ${invoiceNumber}`,
    });
  }
  return {
    others: input.action === "otros" && surplus > 0 ? [{ amount_ves: surplus, invoice_number: invoiceNumber || null }] : [],
    credits,
  };
}

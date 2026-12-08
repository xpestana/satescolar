// Voucher numbers the school chooses when registering an invoice: the form suggests the next free
// one of each tax and the school can change it. The format is the SENIAT's, AAAAMMSSSSSSSS (year,
// month and an 8-digit consecutive), and a number can't repeat in the school for the same tax.

import type { TaxType } from "./types";

export const VOUCHER_NUMBER_PATTERN = /^\d{14}$/;
const MAX_SEQ = 99999999;

/** Numbers already used (issued or voided) or set aside on other unpaid payments, per tax. */
export type TakenVoucherNumbers = Record<TaxType, ReadonlySet<string>>;

export const NO_TAKEN_NUMBERS: TakenVoucherNumbers = { vat: new Set(), islr: new Set() };

export function formatVoucherNumber(date: string, seq: number): string {
  return `${date.slice(0, 4)}${date.slice(5, 7)}${String(seq).padStart(8, "0")}`;
}

/**
 * The next `count` free numbers of a tax, from the school's consecutive on: dated with `date`
 * (YYYY-MM-DD) and skipping any taken. The consecutive wraps after 99999999 like the database's.
 */
export function suggestVoucherNumbers(input: {
  nextSeq: number;
  date: string;
  taken: ReadonlySet<string>;
  count: number;
}): string[] {
  const out: string[] = [];
  let seq = Number.isInteger(input.nextSeq) && input.nextSeq >= 1 && input.nextSeq <= MAX_SEQ ? input.nextSeq : 1;
  for (let tries = 0; out.length < input.count && tries <= MAX_SEQ; tries++) {
    const number = formatVoucherNumber(input.date, seq);
    if (!input.taken.has(number)) out.push(number);
    seq = seq >= MAX_SEQ ? 1 : seq + 1;
  }
  return out;
}

export interface ChosenVoucherNumber {
  /** "Factura 2: " when the payment has several invoices, or "". */
  prefix: string;
  taxType: TaxType;
  number: string;
}

const TAX_LABEL: Record<TaxType, string> = { vat: "IVA", islr: "ISLR" };

/**
 * What's wrong with the numbers chosen on a payment: a bad format, the same number twice in it, or
 * one the school already has. An empty number is fine: it's assigned when the payment is paid.
 */
export function voucherNumberProblems(chosen: ChosenVoucherNumber[], taken: TakenVoucherNumbers): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const { prefix, taxType, number } of chosen) {
    const value = number.trim();
    if (!value) continue;
    const label = `${prefix}El comprobante de ${TAX_LABEL[taxType]}`;
    if (!VOUCHER_NUMBER_PATTERN.test(value)) {
      problems.push(`${label} debe tener 14 dígitos (año, mes y consecutivo).`);
      continue;
    }
    const key = `${taxType}:${value}`;
    if (seen.has(key)) problems.push(`${label} N° ${value} está repetido en este pago.`);
    else if (taken[taxType].has(value)) problems.push(`${label} N° ${value} ya existe en este colegio.`);
    seen.add(key);
  }
  return problems;
}

/** Lines of a payment, as the income report reads them. */
export interface IncomeLines {
  payment_items?: Array<{
    amount_ves: number | null;
    payment_plan_concepts?: { payment_concepts?: { concept_type: string | null } | null } | null;
  }> | null;
  payment_others?: Array<{ amount_ves: number | null }> | null;
}

export interface IncomeCategories {
  mensualidad: number;
  inscripcion: number;
  seguro: number;
  otros: number;
}

/** Concept types with a column of their own; any other type goes to "Otros". */
const COLUMN_BY_TYPE: Record<string, keyof IncomeCategories> = {
  mensualidad: "mensualidad",
  inscripcion: "inscripcion",
  seguro_escolar: "seguro",
};

/**
 * Splits what a payment charged into the columns of the income report. Every line lands in exactly
 * one column, so the columns add up to the lines (special fees used to be left out of all of them).
 */
export function splitIncome(payment: IncomeLines): IncomeCategories {
  const split: IncomeCategories = { mensualidad: 0, inscripcion: 0, seguro: 0, otros: 0 };
  for (const item of payment.payment_items ?? []) {
    const type = item.payment_plan_concepts?.payment_concepts?.concept_type ?? "";
    split[COLUMN_BY_TYPE[type] ?? "otros"] += item.amount_ves || 0;
  }
  for (const other of payment.payment_others ?? []) split.otros += other.amount_ves || 0;
  return split;
}

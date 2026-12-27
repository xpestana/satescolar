/**
 * Reporte de Pagos: **una fila por factura**.
 *
 * Una factura puede cubrir varias cuotas y varios hijos; todo eso se agrega dentro de la misma
 * fila (estudiantes, grados, planes, conceptos y montos) y se puede desplegar para ver el
 * detalle línea por línea. Antes había una fila por cuota y la misma factura aparecía repetida.
 *
 * A diferencia de **Ingresos** (`IncomesReport`), que es un cuadre fiscal de columnas fijas,
 * este reporte es de consulta: trae todo lo que se sabe del pago y se ordena/filtra libremente.
 */

export type PaymentRowKind = "cuota" | "otros" | "exoneracion";

export const ROW_KIND_LABELS: Record<PaymentRowKind, string> = {
  cuota: "Cuota",
  otros: "Otros",
  exoneracion: "Exoneración",
};

/** Detalle de la factura: una cuota cobrada, un ingreso de "Otros" o una cuota exonerada. */
export interface PaymentReportLine {
  id: string;
  kind: PaymentRowKind;
  studentId: string | null;
  studentName: string;
  gradeLabel: string;
  planId: string | null;
  planName: string;
  conceptName: string;
  conceptType: string;
  conceptCurrency: string;
  /** Monto liquidado en la moneda del concepto (USD/EUR); null si la cuota es en VES. */
  originalAmount: number | null;
  amountVes: number;
  discountVes: number;
  discountReason: string;
  exoneratedVes: number;
  exonerationReason: string;
  isPartial: boolean;
}

export interface PaymentReportRow {
  /** Id de la factura; las exoneraciones sin pago usan su propio id. */
  id: string;
  paymentId: string | null;
  invoiceNumber: string;
  controlNumber: string;
  paymentDate: string;
  registeredAt: string;
  status: string;
  /** Estudiantes cubiertos por la factura, en orden y sin repetir. */
  studentNames: string[];
  studentsLabel: string;
  studentDocuments: string;
  gradesLabel: string;
  familyName: string;
  planIds: string[];
  plansLabel: string;
  conceptTypes: string[];
  conceptCurrencies: string[];
  conceptsLabel: string;
  /** Efectivo cobrado en la factura (suma de las líneas). */
  amountVes: number;
  /** `payments.total_amount_ves`, el total emitido. */
  paymentTotalVes: number;
  /** USD rate of the invoice's day (frozen, or calculated for old invoices); null if unknown. */
  usdRate?: number | null;
  usdRateEstimated?: boolean;
  discountVes: number;
  exoneratedVes: number;
  /** Sobrante de esta factura guardado como saldo a favor de la familia. */
  creditGeneratedVes: number;
  /** Saldo a favor que esta factura consumió. */
  creditUsedVes: number;
  hasPartial: boolean;
  methodIds: string[];
  methodsLabel: string;
  banks: string;
  references: string;
  paymentCurrencies: string;
  holderName: string;
  holderDocument: string;
  observations: string;
  lines: PaymentReportLine[];
}

export interface PaymentsReportFilters {
  /** Búsqueda libre: factura, control, referencia, estudiante, familia, titular, concepto. */
  search: string;
  dateFrom: string;
  dateTo: string;
  status: "all" | "completed" | "voided";
  kind: "all" | PaymentRowKind;
  conceptType: string;
  planId: string;
  methodId: string;
  conceptCurrency: string;
  minAmount: string;
  maxAmount: string;
  onlyDiscounts: boolean;
  onlyExonerations: boolean;
  onlyPartial: boolean;
}

export const EMPTY_FILTERS: PaymentsReportFilters = {
  search: "",
  dateFrom: "",
  dateTo: "",
  status: "all",
  kind: "all",
  conceptType: "",
  planId: "",
  methodId: "",
  conceptCurrency: "",
  minAmount: "",
  maxAmount: "",
  onlyDiscounts: false,
  onlyExonerations: false,
  onlyPartial: false,
};

export type PaymentsReportSortKey =
  | "invoiceNumber" | "paymentDate" | "studentsLabel" | "familyName"
  | "conceptsLabel" | "plansLabel" | "amountVes" | "paymentTotalVes" | "status";

export type SortDirection = "asc" | "desc";

/** ¿El usuario tiene algún filtro puesto? (decide si el Excel exporta lo filtrado o todo). */
export function hasActiveFilters(filters: PaymentsReportFilters): boolean {
  return (Object.keys(EMPTY_FILTERS) as (keyof PaymentsReportFilters)[])
    .some((key) => filters[key] !== EMPTY_FILTERS[key]);
}

export interface PaymentsReportTotals {
  /** Facturas mostradas. */
  payments: number;
  /** Líneas de detalle que hay dentro de esas facturas. */
  lines: number;
  amountVes: number;
  discountVes: number;
  exoneratedVes: number;
  /** The same in dollars, each invoice at its own rate. */
  amountUsd?: number;
  discountUsd?: number;
  exoneratedUsd?: number;
  /** Invoices left out of the dollar totals for lack of a rate. */
  withoutRate?: number;
}

export const PAGE_SIZE = 20;

export function pageCount(total: number, pageSize: number = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

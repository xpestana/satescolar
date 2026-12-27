import { invoiceUsdRate, vesToUsd, type DisplayCurrency } from "@/lib/displayCurrency";

/**
 * Pagos › Ingresos: arguments and result of the database function `get_income_report_page`
 * (supabase/migrations/20261227120400_payment_report_pages.sql), which filters, adds up and pages.
 */

export const INCOME_PAGE_SIZE = 20;

/** The filters under the column headers, as typed. */
export interface IncomeFilters {
  fecha: string;
  rif: string;
  nombre: string;
  factura: string;
  control: string;
  total: string;
  mensualidad: string;
  inscripcion: string;
  seguro: string;
  otros: string;
}

export const EMPTY_INCOME_FILTERS: IncomeFilters = {
  fecha: "", rif: "", nombre: "", factura: "", control: "",
  total: "", mensualidad: "", inscripcion: "", seguro: "", otros: "",
};

const TEXT_FILTERS = ["fecha", "rif", "nombre", "factura", "control"] as const;
const AMOUNT_FILTERS = ["total", "mensualidad", "inscripcion", "seguro", "otros"] as const;

export interface IncomeRow {
  id: string;
  /** Number of the invoice within its month; filters never change it. */
  operacion: number;
  fecha: string;
  rif: string;
  nombre: string;
  factura: string;
  control: string;
  total: number;
  mensualidad: number;
  inscripcion: number;
  seguro: number;
  otros: number;
  /** USD rate of the invoice's day (frozen, or calculated for old invoices); null if unknown. */
  tasa: number | null;
  tasaEstimada: boolean;
  totalUsd: number | null;
}

export type IncomeAmounts = Pick<IncomeRow, "total" | "mensualidad" | "inscripcion" | "seguro" | "otros">;

export interface IncomePage {
  /** Invoices that match the filters, in every page. */
  total: number;
  /** "YYYY-MM" of every month with invoices in the year, whatever the filters. */
  months: string[];
  /** Totals of everything that matches, not only of the page. */
  totalsVes: IncomeAmounts;
  /** The same in dollars, each invoice at its own rate. */
  totalsUsd: IncomeAmounts;
  /** Invoices left out of the dollar totals for lack of a rate. */
  withoutRate: number;
  rows: IncomeRow[];
}

export interface IncomePageRequest {
  schoolId: string;
  schoolYearId: string;
  /** "YYYY-MM"; empty for the whole year. */
  month: string;
  filters: IncomeFilters;
  /** The amount filters are written in the currency on screen. */
  currency: DisplayCurrency;
}

/** Arguments of `get_income_report_page`. `limit` null asks for every match (Excel). */
export function incomePageArgs(request: IncomePageRequest, limit: number | null, offset = 0): Record<string, unknown> {
  const filters: Record<string, string | number> = {};
  for (const key of TEXT_FILTERS) {
    const value = request.filters[key].trim();
    if (value) filters[key] = value;
  }
  for (const key of AMOUNT_FILTERS) {
    const value = parseFloat(request.filters[key]);
    if (Number.isFinite(value)) filters[key] = value;
  }
  return {
    _school_id: request.schoolId,
    _school_year_id: request.schoolYearId,
    _month: request.month || null,
    _filters: filters,
    // Only the amount filters depend on the currency: without them, switching it asks for nothing new
    _currency: AMOUNT_FILTERS.some((key) => key in filters) ? request.currency : "VES",
    _limit: limit,
    _offset: Math.max(0, offset),
  };
}

const num = (value: unknown) => Number(value) || 0;
const text = (value: unknown) => (value == null ? "" : String(value));

function amounts(value: unknown): IncomeAmounts {
  const v = (value ?? {}) as Record<string, unknown>;
  return {
    total: num(v.total), mensualidad: num(v.mensualidad), inscripcion: num(v.inscripcion),
    seguro: num(v.seguro), otros: num(v.otros),
  };
}

function incomeRow(row: Record<string, unknown>): IncomeRow {
  const { rate } = invoiceUsdRate({ usd_rate_estimated: num(row.tasa) });
  const split = amounts(row);
  return {
    id: text(row.id),
    operacion: num(row.operacion),
    fecha: text(row.fecha),
    rif: text(row.rif),
    nombre: text(row.nombre),
    factura: text(row.factura),
    control: text(row.control),
    ...split,
    tasa: rate,
    tasaEstimada: Boolean(row.tasa_estimada),
    totalUsd: vesToUsd(split.total, rate),
  };
}

/** The function's jsonb, tolerant of a missing or partial answer. */
export function parseIncomePage(data: unknown): IncomePage {
  const value = (data ?? {}) as Record<string, unknown>;
  const totals = (value.totals ?? {}) as Record<string, unknown>;
  return {
    total: num(value.total),
    months: Array.isArray(value.months) ? value.months.map(text) : [],
    totalsVes: amounts(totals.ves),
    totalsUsd: amounts(totals.usd),
    withoutRate: num(totals.without_rate),
    rows: Array.isArray(value.rows) ? value.rows.map(incomeRow) : [],
  };
}

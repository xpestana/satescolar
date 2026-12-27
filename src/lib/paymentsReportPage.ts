import { sectionDisplayName } from "@/lib/gradeLevels";
import { EMPTY_FILTERS, type PaymentReportRow, type PaymentsReportFilters, type PaymentsReportSortKey, type PaymentsReportTotals, type SortDirection } from "@/lib/paymentsReport";
import {
  buildPaymentReportRows,
  type PlanConceptInfo,
  type RawExoneration,
  type RawFamilyCredit,
  type RawMethodEntry,
  type RawPayment,
  type RawPaymentItem,
  type RawPaymentOther,
} from "@/lib/paymentsReportRows";
import { formatGradeLevel } from "@/lib/utils";

/**
 * Reporte de Pagos: arguments and result of the database function `get_payments_report_page`
 * (supabase/migrations/20261227120400_payment_report_pages.sql). The database filters, sorts, adds
 * up and pages; the page comes as raw records and `buildPaymentReportRows` puts each invoice together.
 */

interface PageStudent {
  id: string;
  name: string | null;
  document_id: string | null;
  family: string | null;
  enrolled: boolean;
  grade_level: string | null;
  section_name: string | null;
  is_technical: boolean | null;
}

type PagePlanConcept = PlanConceptInfo & { id: string; lineage_id?: string | null };

/** What `get_payments_report_page` returns. */
export interface PaymentsReportPageData {
  total: number;
  totals: {
    lines: number;
    amount_ves: number;
    discount_ves: number;
    exonerated_ves: number;
    amount_usd: number;
    discount_usd: number;
    exonerated_usd: number;
    without_rate: number;
  };
  concept_types: string[];
  currencies: string[];
  /** Rows of the page, in order: ids of invoices, or "exoneration:<id>" for a waived fee without one. */
  row_ids: string[];
  payments: RawPayment[];
  items: RawPaymentItem[];
  methods: RawMethodEntry[];
  others: RawPaymentOther[];
  exonerations: RawExoneration[];
  credits: RawFamilyCredit[];
  students: PageStudent[];
  plan_concepts: PagePlanConcept[];
}

/** An invoice with its lines, as the printed invoice reads it (`buildInvoiceData`). */
export type ReportPayment = RawPayment & {
  payment_items: (RawPaymentItem & { payment_plan_concepts: unknown })[];
  payment_method_entries: RawMethodEntry[];
  payment_others: RawPaymentOther[];
};

/** The page as the screen shows it. */
export interface PaymentsReportPage {
  rows: PaymentReportRow[];
  paymentsById: Map<string, ReportPayment>;
  studentNames: Record<string, string>;
  studentGradeLevels: Record<string, string>;
  studentSections: Record<string, string>;
}

export interface PaymentsReportSort {
  key: PaymentsReportSortKey;
  direction: SortDirection;
}

/** Arguments of `get_payments_report_page`. `limit` null asks for every match (Excel). */
export function paymentsReportArgs(
  schoolId: string,
  schoolYearId: string,
  filters: PaymentsReportFilters,
  sort: PaymentsReportSort,
  limit: number | null,
  offset = 0,
): Record<string, unknown> {
  const active: Record<string, string | number | boolean> = {};
  for (const key of Object.keys(EMPTY_FILTERS) as (keyof PaymentsReportFilters)[]) {
    const value = filters[key];
    if (value === EMPTY_FILTERS[key]) continue;
    if (key === "minAmount" || key === "maxAmount") {
      const amount = Number(value);
      if (Number.isFinite(amount)) active[key] = amount;
    } else {
      active[key] = value;
    }
  }
  return {
    _school_id: schoolId,
    _school_year_id: schoolYearId,
    _filters: active,
    _sort: sort.key,
    _descending: sort.direction === "desc",
    _limit: limit,
    _offset: Math.max(0, offset),
  };
}

export function reportTotals(data: PaymentsReportPageData | undefined): PaymentsReportTotals {
  const t = data?.totals;
  return {
    payments: data?.total ?? 0,
    lines: t?.lines ?? 0,
    amountVes: t?.amount_ves ?? 0,
    discountVes: t?.discount_ves ?? 0,
    exoneratedVes: t?.exonerated_ves ?? 0,
    amountUsd: t?.amount_usd ?? 0,
    discountUsd: t?.discount_usd ?? 0,
    exoneratedUsd: t?.exonerated_usd ?? 0,
    withoutRate: t?.without_rate ?? 0,
  };
}

/** Puts the raw records of a page together. `methodLabels`: id of the school's payment method → label. */
export function buildReportPage(
  data: PaymentsReportPageData | undefined,
  methodLabels: Record<string, string>,
): PaymentsReportPage {
  const studentNames: Record<string, string> = {};
  const studentDocuments: Record<string, string> = {};
  const studentFamilies: Record<string, string> = {};
  const studentGrades: Record<string, string> = {};
  const studentGradeLevels: Record<string, string> = {};
  const studentSections: Record<string, string> = {};
  for (const s of data?.students ?? []) {
    studentNames[s.id] = s.name ?? "";
    studentDocuments[s.id] = s.document_id ?? "";
    studentFamilies[s.id] = s.family ?? "";
    if (!s.enrolled) continue;
    const section = sectionDisplayName({ name: s.section_name, is_technical: s.is_technical });
    const grade = formatGradeLevel(s.grade_level);
    studentGrades[s.id] = section ? `${grade} - ${section}` : grade;
    // The printed invoice needs the grade and the section apart
    studentGradeLevels[s.id] = s.grade_level ?? "";
    studentSections[s.id] = section;
  }

  const planConcepts: Record<string, PagePlanConcept> = {};
  for (const pc of data?.plan_concepts ?? []) planConcepts[pc.id] = pc;

  const { payments = [], items = [], methods = [], others = [], exonerations = [], credits = [] } = data ?? {};
  const built = buildPaymentReportRows(
    { payments, items, methodEntries: methods, others, exonerations, credits },
    { studentNames, studentDocuments, studentGrades, studentFamilies, methodLabels, planConcepts },
  );
  const byRowId = new Map(built.map((row) => [row.id, row]));

  const paymentsById = new Map<string, ReportPayment>(
    payments.map((p) => [p.id, { ...p, payment_items: [], payment_method_entries: [], payment_others: [] }]),
  );
  for (const item of items) {
    const info = planConcepts[String(item.plan_concept_id)];
    paymentsById.get(String(item.payment_id))?.payment_items.push({
      ...item,
      // `buildInvoiceData` marks the concepts by id and by lineage (stable between years)
      payment_plan_concepts: info
        ? {
            concept_id: info.concept_id,
            payment_concepts: { id: info.concept_id, name: info.concept_name ?? "", lineage_id: info.lineage_id ?? null },
          }
        : null,
    });
  }
  for (const m of methods) paymentsById.get(String(m.payment_id))?.payment_method_entries.push(m);
  for (const o of others) paymentsById.get(String(o.payment_id))?.payment_others.push(o);

  return {
    rows: (data?.row_ids ?? []).flatMap((id) => byRowId.get(id) ?? []),
    paymentsById,
    studentNames,
    studentGradeLevels,
    studentSections,
  };
}

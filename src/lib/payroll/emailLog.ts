/** Payroll email log: row shape, labels and filters shared by the page and the Excel report. */
import { caracasDateFromTimestamp, todayCaracasIso } from "@/lib/dateUtils";
import { CATEGORY_LABELS } from "./types";

export type PayrollEmailKind = "payment_receipt" | "withholding_voucher" | "monthly_report";
export type PayrollEmailStatus = "sent" | "failed" | "skipped";
export type PayrollEmailTrigger = "manual" | "on_payment" | "cron";

export interface PayrollEmailAttachment {
  filename: string;
  content_type: string;
  size_bytes: number;
}

/** A row of `payroll_email_log` as listed (without the message body). */
export interface PayrollEmailLogRow {
  id: string;
  created_at: string;
  kind: PayrollEmailKind;
  status: PayrollEmailStatus;
  error: string | null;
  recipients: string[];
  bcc: string[];
  sender: string | null;
  subject: string;
  attachments: PayrollEmailAttachment[];
  beneficiary_id: string | null;
  beneficiary_name: string | null;
  beneficiary_category: string | null;
  payment_id: string | null;
  withholding_id: string | null;
  reference: string | null;
  sent_by: string | null;
  sent_by_name: string | null;
  trigger: PayrollEmailTrigger;
  duration_ms: number | null;
  metadata: Record<string, unknown>;
}

export const EMAIL_KIND_LABELS: Record<PayrollEmailKind, string> = {
  payment_receipt: "Recibo de pago",
  withholding_voucher: "Comprobante de retención",
  monthly_report: "Reporte mensual",
};

export const EMAIL_STATUS_LABELS: Record<PayrollEmailStatus, string> = {
  sent: "Enviado",
  failed: "Falló",
  skipped: "No enviado",
};

export const EMAIL_TRIGGER_LABELS: Record<PayrollEmailTrigger, string> = {
  manual: "Manual",
  on_payment: "Al pagar",
  cron: "Automático",
};

/** Category of a logged beneficiary (a snapshot, so it may hold any text). */
export function categoryLabel(category: string | null | undefined): string {
  if (!category) return "";
  return (CATEGORY_LABELS as Record<string, string>)[category] ?? category;
}

export const ALL = "all";

export interface EmailLogFilters {
  /** yyyy-mm-dd, inclusive */
  from: string;
  /** yyyy-mm-dd, inclusive */
  to: string;
  search: string;
  kind: PayrollEmailKind | typeof ALL;
  status: PayrollEmailStatus | typeof ALL;
  category: string;
  trigger: PayrollEmailTrigger | typeof ALL;
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Current month in Venezuela, from the 1st to today. */
export function defaultEmailLogFilters(today: string = todayCaracasIso()): EmailLogFilters {
  return {
    from: `${today.slice(0, 8)}01`,
    to: today,
    search: "",
    kind: ALL,
    status: ALL,
    category: ALL,
    trigger: ALL,
  };
}

const VE_OFFSET = "-04:00"; // Venezuela, no daylight saving

/** created_at bounds for the query: the whole "to" day included, in Venezuelan time. */
export function emailLogDateBounds(filters: Pick<EmailLogFilters, "from" | "to">): { gte: string | null; lt: string | null } {
  const valid = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
  let lt: string | null = null;
  if (valid(filters.to)) {
    const [y, m, d] = filters.to.split("-").map(Number);
    lt = `${ymd(new Date(y, m - 1, d + 1))}T00:00:00${VE_OFFSET}`;
  }
  return { gte: valid(filters.from) ? `${filters.from}T00:00:00${VE_OFFSET}` : null, lt };
}

/** Search text as matched against `search_text` (lowercase); characters that break PostgREST filters are dropped. */
export function emailLogSearchTerm(search: string): string {
  return search.toLowerCase().replace(/[%_,()*\\]/g, " ").replace(/\s+/g, " ").trim();
}

const dmy = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : "");

/** dd/mm/yyyy of an instant, in Venezuela. */
export function formatLogDate(iso: string): string {
  return dmy(caracasDateFromTimestamp(iso));
}

export function formatLogTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-VE", { timeZone: "America/Caracas", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("es-VE", { maximumFractionDigits: 1 })} MB`;
}

/** The filters in words, for the report header. */
export function describeEmailLogFilters(filters: EmailLogFilters): string {
  const parts: string[] = [];
  const from = dmy(filters.from);
  const to = dmy(filters.to);
  parts.push(from && to ? `Del ${from} al ${to}` : from ? `Desde el ${from}` : to ? `Hasta el ${to}` : "Todas las fechas");
  if (filters.kind !== ALL) parts.push(`Tipo: ${EMAIL_KIND_LABELS[filters.kind]}`);
  if (filters.status !== ALL) parts.push(`Estado: ${EMAIL_STATUS_LABELS[filters.status]}`);
  if (filters.category !== ALL) parts.push(`Categoría: ${categoryLabel(filters.category)}`);
  if (filters.trigger !== ALL) parts.push(`Origen: ${EMAIL_TRIGGER_LABELS[filters.trigger]}`);
  if (filters.search.trim()) parts.push(`Búsqueda: "${filters.search.trim()}"`);
  return parts.join(" · ");
}

export function countByStatus(rows: Pick<PayrollEmailLogRow, "status">[]): Record<PayrollEmailStatus, number> {
  const counts: Record<PayrollEmailStatus, number> = { sent: 0, failed: 0, skipped: 0 };
  for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
  return counts;
}

/**
 * What the payment receipt ("Recibo de pago") prints, built from the raw rows of one payment.
 * Pure and tested: the PDF (`receiptPdf.ts`) only draws these strings, and the same data feeds the
 * download (Estado de cuenta, Reporte de Pagos) and the email sent when a payment is registered.
 */
import { formatDateOnly } from "@/lib/dateUtils";
import { formatRate, invoiceUsdRate, type PaymentRateSource } from "@/lib/displayCurrency";

export interface ReceiptSchool {
  name: string;
  rif: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
}

export interface ReceiptSourceItem {
  student_id: string | null;
  concept_name: string | null;
  amount_ves: number | null;
  discount_amount_ves: number | null;
  discount_reason: string | null;
  is_partial: boolean | null;
}

export interface ReceiptSourceOther {
  amount_ves: number | null;
  notes: string | null;
}

export interface ReceiptSourceMethod {
  /** Label already resolved from the school's payment methods. */
  label: string;
  currency: string | null;
  amount_original: number | null;
  amount_ves: number | null;
  exchange_rate: number | null;
  reference_code: string | null;
}

export interface ReceiptSourcePayment extends PaymentRateSource {
  id: string;
  payment_date: string | null;
  status: string | null;
  invoice_number: string | null;
  control_number: string | null;
  invoice_name: string | null;
  invoice_rif: string | null;
  total_amount_ves: number | null;
  student_id: string | null;
}

export interface ReceiptSource {
  school: ReceiptSchool;
  payment: ReceiptSourcePayment;
  items: ReceiptSourceItem[];
  others: ReceiptSourceOther[];
  methods: ReceiptSourceMethod[];
  /** Display name of every student of the payment, by id. */
  studentNames: Record<string, string>;
  /** The family's primary representative, used when the invoice has no holder. */
  representative?: { name: string; documentId: string | null } | null;
}

export interface ReceiptConceptRow {
  concept: string;
  amount: string;
  discount: string;
}

export interface ReceiptMethodRow {
  method: string;
  rate: string;
  reference: string;
}

export interface PaymentReceiptData {
  school: ReceiptSchool;
  students: string;
  date: string;
  representative: string;
  representativeId: string;
  invoiceNumber: string | null;
  controlNumber: string | null;
  voided: boolean;
  concepts: ReceiptConceptRow[];
  total: ReceiptConceptRow;
  methods: ReceiptMethodRow[];
  /** "Equivalente a 50,00 USD a la tasa BCV 156,37 del día del pago", when the rate is known. */
  usdNote: string | null;
  /** Reasons of the discounts given in this payment, joined. */
  discountReasons: string | null;
  fileName: string;
}

const DASH = "—";
const NO_FILE_CHARS = /[^A-Za-z0-9_-]+/g;

function num(value: number | null | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function text(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/** "1.234,56" */
export function formatMoney(value: number): string {
  return value.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "Bs. 1.234,56" */
export function formatBs(value: number): string {
  return `Bs. ${formatMoney(value)}`;
}

/** Students of the payment in the order they were charged: the payment's own student first. */
function orderedStudentIds(source: ReceiptSource): string[] {
  const ids: string[] = [];
  const add = (id: string | null | undefined) => {
    if (id && !ids.includes(id)) ids.push(id);
  };
  add(source.payment.student_id);
  source.items.forEach((item) => add(item.student_id));
  return ids;
}

function conceptRows(source: ReceiptSource, severalStudents: boolean): ReceiptConceptRow[] {
  const rows = source.items.map((item) => {
    const studentId = item.student_id ?? source.payment.student_id ?? "";
    const parts = [text(item.concept_name) || "Concepto"];
    if (severalStudents && source.studentNames[studentId]) parts.push(source.studentNames[studentId]);
    const concept = parts.join(" — ") + (item.is_partial ? " (abono)" : "");
    const discount = num(item.discount_amount_ves);
    return { concept, amount: formatBs(num(item.amount_ves)), discount: discount > 0 ? formatBs(discount) : DASH };
  });
  source.others.forEach((other) => {
    const note = text(other.notes);
    rows.push({ concept: note ? `Otros — ${note}` : "Otros", amount: formatBs(num(other.amount_ves)), discount: DASH });
  });
  return rows;
}

function methodRows(source: ReceiptSource, usdRate: number | null): ReceiptMethodRow[] {
  return source.methods.map((m) => {
    const currency = text(m.currency).toUpperCase() || "VES";
    const isVes = currency === "VES";
    const amount = isVes ? formatBs(num(m.amount_ves)) : `${formatMoney(num(m.amount_original))} ${currency}`;
    // A payment in bolívares shows the day's USD rate the invoice was charged at.
    const rate = isVes ? usdRate : num(m.exchange_rate) || null;
    return {
      method: `${text(m.label) || DASH} (${amount})`,
      rate: formatRate(rate),
      reference: text(m.reference_code) || DASH,
    };
  });
}

export function buildPaymentReceiptData(source: ReceiptSource): PaymentReceiptData {
  const { payment } = source;
  const studentIds = orderedStudentIds(source);
  const students = studentIds.map((id) => source.studentNames[id]).filter(Boolean).join(", ");
  const usdRate = invoiceUsdRate(payment).rate;
  const totalVes = num(payment.total_amount_ves);
  const discountTotal = source.items.reduce((sum, item) => sum + num(item.discount_amount_ves), 0);
  const reasons = Array.from(
    new Set(source.items.filter((i) => num(i.discount_amount_ves) > 0).map((i) => text(i.discount_reason)).filter(Boolean)),
  );

  const holder = text(payment.invoice_name);
  const representative = holder || text(source.representative?.name);
  const representativeId = holder ? text(payment.invoice_rif) : text(source.representative?.documentId);

  const suffix = (text(payment.invoice_number) || payment.id.slice(0, 8)).replace(NO_FILE_CHARS, "-");

  return {
    school: source.school,
    students: students || DASH,
    date: payment.payment_date ? formatDateOnly(payment.payment_date) : DASH,
    representative: representative || DASH,
    representativeId: representativeId || DASH,
    invoiceNumber: text(payment.invoice_number) || null,
    controlNumber: text(payment.control_number) || null,
    voided: payment.status === "voided",
    concepts: conceptRows(source, studentIds.length > 1),
    total: { concept: "Total pagado", amount: formatBs(totalVes), discount: discountTotal > 0 ? formatBs(discountTotal) : DASH },
    methods: methodRows(source, usdRate),
    usdNote: usdRate && totalVes > 0
      ? `Equivalente a ${formatMoney(totalVes / usdRate)} USD a la tasa BCV ${formatRate(usdRate)} del día del pago.`
      : null,
    discountReasons: reasons.length > 0 ? reasons.join(" · ") : null,
    fileName: `recibo_${suffix}.pdf`,
  };
}

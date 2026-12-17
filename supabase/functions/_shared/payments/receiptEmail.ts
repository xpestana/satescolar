import { escapeHtml, wrapWithEmailLayout } from "../email/layout.ts";

/** Largest PDF accepted from the app, in base64 characters (~3 MB of file). */
const MAX_PDF_BASE64 = 4_000_000;

/** A PDF sent by the app as base64; null when it is anything else or too big. */
export function validPdfBase64(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 100 || value.length > MAX_PDF_BASE64) return null;
  if (!/^[A-Za-z0-9+/=\s]+$/.test(value)) return null;
  try {
    return atob(value.slice(0, 8)).startsWith("%PDF") ? value.replace(/\s+/g, "") : null;
  } catch {
    return null;
  }
}

/** `recibo_016836.pdf`-style name: only safe characters, always ending in `.pdf`. */
export function safePdfFileName(value: unknown, fallback = "recibo.pdf"): string {
  if (typeof value !== "string") return fallback;
  const base = value.replace(/\.pdf$/i, "").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return base ? `${base}.pdf` : fallback;
}

/** Families a payment belongs to: its own (family mode) or its students' (student mode). */
export function paymentFamilyIds(
  paymentFamilyId: string | null,
  students: { family_id: string | null }[],
): string[] {
  const ids = [paymentFamilyId, ...students.map((s) => s.family_id)].filter((id): id is string => !!id);
  return Array.from(new Set(ids));
}

export interface ReceiptEmailInput {
  schoolName: string;
  logoUrl: string | null;
  invoiceNumber: string | null;
  paymentDate: string | null;
  totalVes: number;
}

function formatDate(value: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "");
  return m ? `${Number(m[3])}/${Number(m[2])}/${m[1]}` : "";
}

export function receiptEmailSubject(input: Pick<ReceiptEmailInput, "schoolName" | "invoiceNumber">): string {
  const number = input.invoiceNumber?.trim();
  return `Recibo de pago${number ? ` N° ${number}` : ""} - ${input.schoolName}`;
}

/** Short message that goes with the attached receipt, in the platform's email layout. */
export function buildReceiptEmailHtml(input: ReceiptEmailInput): string {
  const total = input.totalVes.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const date = formatDate(input.paymentDate);
  const number = input.invoiceNumber?.trim();
  const details = [
    number ? `<li>Factura N°: <strong>${escapeHtml(number)}</strong></li>` : "",
    date ? `<li>Fecha: <strong>${escapeHtml(date)}</strong></li>` : "",
    `<li>Monto: <strong>Bs. ${escapeHtml(total)}</strong></li>`,
  ].join("");
  const body = `<p>Estimado(a) representante:</p>
<p>Le confirmamos que registramos su pago. Adjuntamos el recibo en PDF.</p>
<ul>${details}</ul>
<p>Gracias por su pago.</p>
<p style="color:#888;font-size:12px;">Este correo se envió automáticamente desde SAT Escolar.</p>`;
  return wrapWithEmailLayout(body, {
    primaryColor: "#1f4e79",
    textColor: "#ffffff",
    schoolName: input.schoolName,
    logoUrl: input.logoUrl,
  });
}

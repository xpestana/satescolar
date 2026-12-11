/**
 * Builds the row of `payroll_email_log` for one payroll email. Pure (no Deno, no network) so
 * vitest covers it; `emailLog.ts` sends through the mailer and inserts the row.
 */
import { asciiSubject, stripTrailingWhitespace, type OutgoingEmail, type SendResult } from "../email/mailerCore.ts";

export type PayrollEmailKind = "payment_receipt" | "withholding_voucher" | "monthly_report";
export type PayrollEmailStatus = "sent" | "failed" | "skipped";
export type PayrollEmailTrigger = "manual" | "on_payment" | "cron";

/** What the function knows about the email besides the message itself. */
export interface PayrollEmailContext {
  schoolId: string;
  kind: PayrollEmailKind;
  trigger: PayrollEmailTrigger;
  functionName: string;
  beneficiaryId?: string | null;
  beneficiaryName?: string | null;
  beneficiaryCategory?: string | null;
  paymentId?: string | null;
  withholdingId?: string | null;
  reference?: string | null;
  sentBy?: string | null;
  sentByName?: string | null;
  metadata?: Record<string, unknown>;
}

export interface PayrollEmailLogRow {
  school_id: string;
  kind: PayrollEmailKind;
  status: PayrollEmailStatus;
  error: string | null;
  recipients: string[];
  bcc: string[];
  sender: string | null;
  subject: string;
  html_body: string | null;
  attachments: { filename: string; content_type: string; size_bytes: number }[];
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

/** Bytes of a base64 payload, without decoding it. */
export function base64Size(content: string): number {
  const clean = (content ?? "").replace(/\s+/g, "");
  if (!clean) return 0;
  const padding = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

const clean = (value: string | null | undefined) => {
  const v = (value ?? "").trim();
  return v ? v : null;
};

export function buildPayrollEmailLogRow(input: {
  context: PayrollEmailContext;
  /** The email as the function tried to send it; null when nothing was sent (no email on file). */
  email: OutgoingEmail | null;
  /** null = skipped */
  result: SendResult | null;
  sender?: string | null;
  durationMs?: number | null;
  skipReason?: string | null;
}): PayrollEmailLogRow {
  const { context: c, email, result } = input;
  const status: PayrollEmailStatus = !result ? "skipped" : result.sent ? "sent" : "failed";
  return {
    school_id: c.schoolId,
    kind: c.kind,
    status,
    error: status === "failed" ? clean(result?.error) ?? "Error desconocido" : status === "skipped" ? clean(input.skipReason) : null,
    recipients: (email?.to ?? []).map((r) => r.trim()).filter(Boolean),
    bcc: (email?.bcc ?? []).map((r) => r.trim()).filter(Boolean),
    sender: clean(input.sender),
    // As it actually goes out: the mailer sends ASCII subjects.
    subject: email ? asciiSubject(email.subject) : "",
    html_body: email?.html ? stripTrailingWhitespace(email.html) : email?.text ?? null,
    attachments: (email?.attachments ?? []).map((a) => ({
      filename: a.filename,
      content_type: a.contentType,
      size_bytes: base64Size(a.content),
    })),
    beneficiary_id: c.beneficiaryId ?? null,
    beneficiary_name: clean(c.beneficiaryName),
    beneficiary_category: clean(c.beneficiaryCategory),
    payment_id: c.paymentId ?? null,
    withholding_id: c.withholdingId ?? null,
    reference: clean(c.reference),
    sent_by: c.sentBy ?? null,
    sent_by_name: clean(c.sentByName),
    trigger: c.trigger,
    duration_ms: input.durationMs == null ? null : Math.max(0, Math.round(input.durationMs)),
    metadata: { function: c.functionName, ...(c.metadata ?? {}) },
  };
}

import { mailer, type OutgoingEmail, type SendResult } from "../email/mailer.ts";
import { schoolSenderName } from "../email/schoolSender.ts";
import { buildPayrollEmailLogRow, type PayrollEmailContext } from "./emailLogCore.ts";

export type { PayrollEmailContext } from "./emailLogCore.ts";

// deno-lint-ignore no-explicit-any
type AdminClient = any;

async function insertRow(admin: AdminClient, row: unknown): Promise<void> {
  try {
    const { error } = await admin.from("payroll_email_log").insert(row);
    if (error) console.error("[payroll-email-log] insert:", error);
  } catch (e) {
    // The log never breaks the email itself.
    console.error("[payroll-email-log] insert threw:", e);
  }
}

/** Sends through the platform mailer and records the attempt (sent or failed). */
export async function sendAndLogPayrollEmail(
  admin: AdminClient,
  context: PayrollEmailContext,
  email: OutgoingEmail,
): Promise<SendResult> {
  const started = Date.now();
  // Sent on the school's behalf: its name as sender unless the caller chose one.
  const fromName = email.fromName ?? (await schoolSenderName(admin, context.schoolId));
  const result = await mailer.send({ ...email, fromName });
  await insertRow(
    admin,
    buildPayrollEmailLogRow({ context, email, result, sender: mailer.senderAddress(), durationMs: Date.now() - started }),
  );
  return result;
}

/** Records an email that wasn't sent (e.g. the beneficiary has no email). */
export async function logSkippedPayrollEmail(
  admin: AdminClient,
  context: PayrollEmailContext,
  reason: string,
  email: Partial<OutgoingEmail> = {},
): Promise<void> {
  await insertRow(
    admin,
    buildPayrollEmailLogRow({
      context,
      email: { to: email.to ?? [], bcc: email.bcc, subject: email.subject ?? "", html: email.html },
      result: null,
      skipReason: reason,
    }),
  );
}

/** Name of the user who triggered the email, for the log. */
export async function userDisplayName(admin: AdminClient, user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> }): Promise<string | null> {
  try {
    const { data } = await admin.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
    const name = (data?.full_name as string | undefined)?.trim() || (user.user_metadata?.full_name as string | undefined)?.trim();
    return name || user.email || null;
  } catch {
    return user.email ?? null;
  }
}

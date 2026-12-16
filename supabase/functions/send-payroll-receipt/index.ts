import { logSkippedPayrollEmail, sendAndLogPayrollEmail, userDisplayName, type PayrollEmailContext } from "../_shared/payroll/emailLog.ts";
import { isSchoolModuleActive } from "../_shared/schoolModules.ts";
import {
  buildReceiptAttachmentHtml,
  buildReceiptHtml,
  type Currency,
  type ReceiptEmailData,
  type ReceiptLine,
} from "../_shared/payrollEmail.ts";

// Prevent SMTP/TLS internal errors from crashing the edge worker.
if (typeof addEventListener === "function") {
  addEventListener("unhandledrejection", (e: any) => {
    console.error("[send-payroll-receipt] unhandledrejection swallowed:", e?.reason ?? e);
    e?.preventDefault?.();
  });
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const CATEGORY_LABELS: Record<string, string> = {
  teacher: "Docente",
  admin: "Administrativo",
  worker: "Obrero",
  board: "Junta directiva y socios",
  supplier: "Proveedor",
  other: "Otros",
};
const METHOD_LABELS: Record<string, string> = {
  transfer: "Transferencia",
  mobile_payment: "Pago móvil",
  cash: "Efectivo",
  check: "Cheque",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value.length <= 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-VE", { day: "2-digit", month: "long", year: "numeric" });
}

/** A PDF sent by the app, as base64. Anything else (or too big) is ignored. */
function validPdfBase64(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 100 || value.length > 4_000_000) return null;
  if (!/^[A-Za-z0-9+/=\s]+$/.test(value)) return null;
  try {
    return atob(value.slice(0, 8)).startsWith("%PDF") ? value.replace(/\s+/g, "") : null;
  } catch {
    return null;
  }
}

function fileSafe(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "pago";
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "No authorization header" }, 401);

    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: "Invalid token" }, 401);

    const { payment_id, pdf_base64 } = await req.json();
    if (!payment_id) return json({ error: "payment_id is required" }, 400);

    // Load the payment with its relations.
    const { data: payment, error: pErr } = await admin
      .from("payroll_payments")
      .select(
        "*, payroll_beneficiaries(full_name, document_id, tax_id, category, email), " +
          "payroll_periods(name), payroll_payment_methods(method_type, label)"
      )
      .eq("id", payment_id)
      .single();
    if (pErr || !payment) return json({ error: "Pago no encontrado" }, 404);

    // Authorize: caller must belong to the payment's school (or be admin).
    const { data: roles } = await admin
      .from("user_roles")
      .select("role, school_id")
      .eq("user_id", user.id);
    const allowed = (roles ?? []).some(
      (r: any) => r.role === "admin" || r.school_id === payment.school_id
    );
    if (!allowed) return json({ error: "No autorizado" }, 403);

    // Payroll is part of the payments module (docs/desc/19-modulos.md); admins are never gated.
    const isAdmin = (roles ?? []).some((r: any) => r.role === "admin");
    if (!isAdmin && !(await isSchoolModuleActive(admin, payment.school_id, "payments"))) {
      return json({ error: "El módulo de Pagos no está activo en este colegio", status: "module_inactive" }, 403);
    }

    const beneficiary = payment.payroll_beneficiaries;
    const to = beneficiary?.email?.trim();
    const logContext: PayrollEmailContext = {
      schoolId: payment.school_id,
      kind: "payment_receipt",
      // Sent from the payment's envelope button; paying no longer emails it (16/12/2026).
      trigger: "manual",
      functionName: "send-payroll-receipt",
      beneficiaryId: payment.beneficiary_id,
      beneficiaryName: beneficiary?.full_name ?? null,
      beneficiaryCategory: beneficiary?.category ?? null,
      paymentId: payment.id,
      reference: payment.payroll_periods?.name ?? null,
      sentBy: user.id,
      sentByName: await userDisplayName(admin, user),
      metadata: {
        payment_kind: payment.payment_kind,
        currency: payment.currency,
        net_amount: Number(payment.net_amount) || 0,
        net_amount_ves: Number(payment.net_amount_ves) || 0,
        payment_reference: payment.payment_reference ?? null,
        payment_date: payment.payment_date ?? null,
      },
    };
    if (!to) {
      await logSkippedPayrollEmail(admin, logContext, "El beneficiario no tiene correo registrado", {
        subject: `Recibo de pago - ${payment.payroll_periods?.name ?? "—"}`,
      });
      return json({ success: true, emailSent: false, reason: "beneficiary-without-email" });
    }

    // Items -> earnings / deductions.
    const { data: items } = await admin
      .from("payroll_payment_items")
      .select("concept_kind, description, amount, amount_ves")
      .eq("payment_id", payment_id);

    const currency = (payment.currency as Currency) ?? "VES";
    const rate = Number(payment.exchange_rate) || 0;
    const earnings: ReceiptLine[] = [];
    const deductions: ReceiptLine[] = [];
    for (const it of items ?? []) {
      const amount = Number(it.amount) || 0;
      // Lines saved with their bolívares add up exactly; older lines are converted.
      const amountVes =
        currency === "VES" ? amount : it.amount_ves != null ? Number(it.amount_ves) : Math.round(amount * rate * 100) / 100;
      const line = { description: it.description || "Concepto", amount, amountVes };
      if (it.concept_kind === "deduction") deductions.push(line);
      else earnings.push(line);
    }

    const { data: school } = await admin
      .from("schools")
      .select("name")
      .eq("id", payment.school_id)
      .single();

    const data: ReceiptEmailData = {
      schoolName: school?.name ?? "SAT Escolar",
      beneficiaryName: beneficiary?.full_name ?? "—",
      documentId: beneficiary?.document_id ?? beneficiary?.tax_id ?? "—",
      categoryLabel: CATEGORY_LABELS[beneficiary?.category] ?? "—",
      periodName: payment.payroll_periods?.name ?? "—",
      currency,
      exchangeRate: Number(payment.exchange_rate) || 0,
      earnings,
      deductions,
      gross: Number(payment.gross_amount) || 0,
      deductionsTotal: Number(payment.deductions_amount) || 0,
      net: Number(payment.net_amount) || 0,
      netVes: Number(payment.net_amount_ves) || 0,
      methodLabel: payment.payroll_payment_methods
        ? payment.payroll_payment_methods.label || METHOD_LABELS[payment.payroll_payment_methods.method_type] || "—"
        : "—",
      paymentDate: formatDate(payment.payment_date),
      paymentReference: payment.payment_reference?.trim() || "—",
      notes: payment.notes ?? "",
    };

    // Salaries: the app sends the payslip PDF (same code as the download) and it goes attached.
    const pdf = payment.payment_kind === "payroll" ? validPdfBase64(pdf_base64) : null;
    const subject = `Recibo de pago - ${data.periodName}`;
    const result = pdf
      ? await sendAndLogPayrollEmail(admin, logContext, {
        to: [to],
        subject,
        html: buildReceiptAttachmentHtml({
          schoolName: data.schoolName,
          beneficiaryName: data.beneficiaryName,
          periodName: data.periodName,
          netVes: data.netVes,
        }),
        attachments: [
          { filename: `recibo-${fileSafe(data.periodName)}.pdf`, content: pdf, contentType: "application/pdf" },
        ],
      })
      : await sendAndLogPayrollEmail(admin, logContext, { to: [to], subject, html: buildReceiptHtml(data) });

    if (!result.sent) return json({ error: result.error || "Error al enviar el recibo" }, 502);
    return json({ success: true, emailSent: true, ...(pdf ? { attached: true } : {}) });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[send-payroll-receipt] error:", error);
    return json({ error: message || "Error al enviar el recibo" }, 500);
  }
}

if (import.meta.main) Deno.serve(handler);

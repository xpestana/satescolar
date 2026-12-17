import { getCallerRole } from "../_shared/callerRole.ts";
import { collectFamilyEmails } from "../_shared/email/delinquency.ts";
import { mailer } from "../_shared/email/mailer.ts";
import {
  buildReceiptEmailHtml,
  paymentFamilyIds,
  receiptEmailSubject,
  safePdfFileName,
  validPdfBase64,
} from "../_shared/payments/receiptEmail.ts";
import { hasSchoolPermission } from "../_shared/schoolPermissions.ts";
import { isSchoolModuleActive } from "../_shared/schoolModules.ts";

/**
 * Emails the receipt of a school payment ("Registro de Pagos") to its family: the family's
 * account email plus every representative with an email. The app builds the PDF with the same
 * code as the download and sends it as `pdf_base64`; the recipients are always resolved here,
 * never taken from the request. See docs/desc/12-pagos.md (Recibo de pago por correo).
 */

// Prevent SMTP/TLS internal errors from crashing the edge worker.
if (typeof addEventListener === "function") {
  addEventListener("unhandledrejection", (e: PromiseRejectionEvent) => {
    console.error("[send-payment-receipt] unhandledrejection swallowed:", e?.reason ?? e);
    e?.preventDefault?.();
  });
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "No autorizado" }, 401);

    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: "Sesión inválida" }, 401);

    const body = await req.json().catch(() => ({}));
    const paymentId = typeof body?.payment_id === "string" ? body.payment_id : "";
    if (!UUID_RE.test(paymentId)) return json({ error: "payment_id inválido" }, 400);
    const pdf = validPdfBase64(body?.pdf_base64);
    if (!pdf) return json({ error: "El recibo PDF no es válido" }, 400);

    const { data: payment } = await admin
      .from("payments")
      .select("id, school_id, family_id, student_id, status, invoice_number, payment_date, total_amount_ves")
      .eq("id", paymentId)
      .maybeSingle();
    if (!payment) return json({ error: "Pago no encontrado" }, 404);

    // Admin, or staff of THIS school who can register payments (owners hold every permission).
    const isAdmin = !!(await getCallerRole(admin, user.id, ["admin"]));
    if (!isAdmin) {
      const { data: staffRows } = await admin
        .from("user_roles")
        .select("is_owner")
        .eq("user_id", user.id)
        .eq("role", "school")
        .eq("school_id", payment.school_id);
      if (!staffRows || staffRows.length === 0) return json({ error: "No autorizado" }, 403);
      const isOwner = staffRows.some((r: { is_owner: boolean | null }) => r.is_owner === true);
      const allowed = await hasSchoolPermission(admin, {
        userId: user.id,
        schoolId: payment.school_id,
        isOwner,
        permission: "payments.register",
      });
      if (!allowed) return json({ error: "No tiene permiso para enviar recibos de pago" }, 403);
      if (!(await isSchoolModuleActive(admin, payment.school_id, "payments"))) {
        return json({ error: "El módulo de Pagos no está activo en este colegio", status: "module_inactive" }, 403);
      }
    }

    if (payment.status === "voided") return json({ error: "El pago está anulado; no se envía su recibo" }, 409);

    // Students of the payment (student mode keeps it on the payment, family mode on each line).
    const { data: items } = await admin.from("payment_items").select("student_id").eq("payment_id", paymentId);
    const studentIds = Array.from(
      new Set([payment.student_id, ...(items ?? []).map((i: { student_id: string | null }) => i.student_id)].filter(Boolean)),
    ) as string[];
    const { data: students } = studentIds.length
      ? await admin.from("students").select("family_id").in("id", studentIds)
      : { data: [] };
    const familyIds = paymentFamilyIds(payment.family_id, students ?? []);

    const recipients: string[] = [];
    if (familyIds.length > 0) {
      const [{ data: families }, { data: representatives }] = await Promise.all([
        admin.from("families").select("id, user_id").in("id", familyIds),
        admin.from("representatives").select("family_id, email, form_data").in("family_id", familyIds),
      ]);
      for (const family of families ?? []) {
        const account = family.user_id
          ? (await admin.auth.admin.getUserById(family.user_id)).data?.user?.email ?? null
          : null;
        const reps = (representatives ?? []).filter((r: { family_id: string }) => r.family_id === family.id);
        for (const email of collectFamilyEmails(account, reps)) {
          if (!recipients.includes(email)) recipients.push(email);
        }
      }
    }
    if (recipients.length === 0) return json({ success: true, emailSent: false, reason: "no-email" });

    const { data: school } = await admin
      .from("schools")
      .select("name, logo_url")
      .eq("id", payment.school_id)
      .single();
    const input = {
      schoolName: school?.name ?? "SAT Escolar",
      logoUrl: school?.logo_url ?? null,
      invoiceNumber: payment.invoice_number ?? null,
      paymentDate: payment.payment_date ?? null,
      totalVes: Number(payment.total_amount_ves) || 0,
    };

    const result = await mailer.send({
      // The family sees the school as sender; the address stays the platform's (SPF/DKIM).
      fromName: input.schoolName,
      to: recipients,
      subject: receiptEmailSubject(input),
      html: buildReceiptEmailHtml(input),
      attachments: [
        { filename: safePdfFileName(body?.file_name), content: pdf, contentType: "application/pdf" },
      ],
    });
    if (!result.sent) {
      console.error(`[send-payment-receipt] payment ${paymentId}: ${result.error}`);
      return json({ error: result.error || "No se pudo enviar el recibo por correo" }, 502);
    }
    console.log(`[send-payment-receipt] payment ${paymentId} sent to ${recipients.length} recipient(s)`);
    return json({ success: true, emailSent: true, recipients });
  } catch (error) {
    console.error("[send-payment-receipt] error:", error);
    return json({ error: "No se pudo enviar el recibo por correo" }, 500);
  }
}

if (import.meta.main) Deno.serve(handler);

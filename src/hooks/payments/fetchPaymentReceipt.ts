import { supabase } from "@/integrations/supabase/client";
import { FAMILY_CREDIT_METHOD } from "@/lib/familyCredit";
import { resolveImageToPngDataUrl } from "@/lib/image-resolve";
import { buildPaymentReceiptData, type PaymentReceiptData } from "@/lib/paymentReceipt/receiptData";
import { RECEIPT_LOGO_MAX_PX, shrinkImageDataUrl } from "@/lib/imageShrink";
import { studentFullName, type PersonFormData } from "@/lib/studentName";

export interface PaymentReceiptBundle {
  data: PaymentReceiptData;
  /** The school's logo as a PNG data URL, or null when it has none or it failed to load. */
  logo: string | null;
}

interface ItemRow {
  student_id: string | null;
  amount_ves: number | null;
  discount_amount_ves: number | null;
  discount_reason: string | null;
  is_partial: boolean | null;
  payment_plan_concepts: { payment_concepts: { name: string | null } | null } | null;
}

interface StudentRow {
  id: string;
  family_id: string | null;
  form_data: PersonFormData;
}

/** Saved method ids are the school's method; older rows keep the raw type ("transferencia"). */
function methodLabel(raw: string, labels: Map<string, string>): string {
  if (raw === FAMILY_CREDIT_METHOD) return "Saldo a favor";
  const label = labels.get(raw);
  if (label) return label;
  return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : "—";
}

function representativeName(formData: PersonFormData): string {
  const name = studentFullName(formData);
  return name === "Sin nombre" ? "" : name;
}

/** Reads everything the receipt of one payment prints (RLS limits it to the user's school). */
export async function fetchPaymentReceipt(paymentId: string): Promise<PaymentReceiptBundle> {
  const { data: payment, error } = await supabase
    .from("payments")
    .select(
      "id, school_id, family_id, student_id, payment_date, status, invoice_number, control_number, " +
        "invoice_name, invoice_rif, total_amount_ves, concept_rates, usd_rate_estimated",
    )
    .eq("id", paymentId)
    .single();
  if (error) throw error;
  const p = payment as unknown as {
    id: string;
    school_id: string;
    family_id: string | null;
    student_id: string | null;
    payment_date: string | null;
    status: string | null;
    invoice_number: string | null;
    control_number: string | null;
    invoice_name: string | null;
    invoice_rif: string | null;
    total_amount_ves: number | null;
    concept_rates: unknown;
    usd_rate_estimated: number | null;
  };

  const [items, others, methods, school, schoolMethods] = await Promise.all([
    supabase
      .from("payment_items")
      .select("student_id, amount_ves, discount_amount_ves, discount_reason, is_partial, payment_plan_concepts(payment_concepts(name))")
      .eq("payment_id", paymentId)
      .order("created_at"),
    supabase.from("payment_others").select("amount_ves, notes").eq("payment_id", paymentId).order("created_at"),
    supabase
      .from("payment_method_entries")
      .select("method, currency, amount_original, amount_ves, exchange_rate, reference_code")
      .eq("payment_id", paymentId)
      .order("created_at"),
    supabase.from("schools").select("name, rif, address, email, phone, logo_url").eq("id", p.school_id).single(),
    supabase.from("school_payment_methods").select("id, label").eq("school_id", p.school_id),
  ]);
  const failed = items.error ?? others.error ?? methods.error ?? school.error ?? schoolMethods.error;
  if (failed) throw failed;

  const itemRows = (items.data ?? []) as unknown as ItemRow[];
  const studentIds = Array.from(
    new Set([p.student_id, ...itemRows.map((i) => i.student_id)].filter((id): id is string => !!id)),
  );
  const { data: studentData, error: studentsError } = studentIds.length
    ? await supabase.from("students").select("id, family_id, form_data").in("id", studentIds)
    : { data: [], error: null };
  if (studentsError) throw studentsError;
  const students = (studentData ?? []) as unknown as StudentRow[];

  const familyId = p.family_id ?? students.find((s) => s.family_id)?.family_id ?? null;
  let representative: { name: string; documentId: string | null } | null = null;
  if (familyId && !p.invoice_name?.trim()) {
    const { data: reps } = await supabase
      .from("representatives")
      .select("is_primary, document_id, form_data")
      .eq("family_id", familyId);
    const rep = (reps ?? []).find((r) => r.is_primary) ?? reps?.[0];
    if (rep) representative = { name: representativeName(rep.form_data as PersonFormData), documentId: rep.document_id };
  }

  const labels = new Map((schoolMethods.data ?? []).map((m) => [m.id as string, m.label as string]));
  const s = school.data;
  const data = buildPaymentReceiptData({
    school: { name: s?.name ?? "", rif: s?.rif ?? null, address: s?.address ?? null, email: s?.email ?? null, phone: s?.phone ?? null },
    payment: p,
    items: itemRows.map((i) => ({
      student_id: i.student_id,
      concept_name: i.payment_plan_concepts?.payment_concepts?.name ?? null,
      amount_ves: i.amount_ves,
      discount_amount_ves: i.discount_amount_ves,
      discount_reason: i.discount_reason,
      is_partial: i.is_partial,
    })),
    others: others.data ?? [],
    methods: (methods.data ?? []).map((m) => ({ ...m, label: methodLabel(m.method, labels) })),
    studentNames: Object.fromEntries(students.map((st) => [st.id, studentFullName(st.form_data)])),
    representative,
  });

  const fullLogo = s?.logo_url ? await resolveImageToPngDataUrl(s.logo_url).catch(() => null) : null;
  const logo = fullLogo ? await shrinkImageDataUrl(fullLogo, RECEIPT_LOGO_MAX_PX) : null;
  return { data, logo };
}

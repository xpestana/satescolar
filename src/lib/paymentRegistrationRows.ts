/**
 * Rows of Registrar pago and Pago por familia as the screens and the payment forms read them, built
 * from what get_payment_registration_page / get_family_payment_page return
 * (supabase/migrations/20261219150000_payment_registration_pages.sql). They keep the shape the
 * screens had when they joined enrollments, students and plans in the browser.
 */
import type { DisplayCurrency } from "@/lib/displayCurrency";

interface RawStudent {
  id: string;
  document_id: string | null;
  family_id: string | null;
  status?: string;
  form_data: Record<string, string>;
}

interface RawSection {
  id: string;
  name: string | null;
  grade_level: string | null;
  is_technical: boolean | null;
}

/** A student_payment_plans row with its plan name, as the forms expect. */
export interface StudentPlan {
  id: string;
  plan_id: string;
  student_id: string;
  payment_plans: { name: string | null } | null;
  [column: string]: unknown;
}

export interface RawPaymentRegistrationRow {
  enrollment_id: string | null;
  student: RawStudent;
  section: RawSection | null;
  plan: StudentPlan | null;
  pending_ves: number;
  pending_usd: number;
}

export interface PaymentRegistrationRow {
  /** The enrollment id, or "unenrolled-<student id>" for a student without one this year. */
  id: string;
  section_id: string | null;
  students: RawStudent;
  sections: RawSection | null;
  plan: StudentPlan | null;
  pendingVes: number;
  pendingUsd: number;
}

export function toPaymentRegistrationRow(r: RawPaymentRegistrationRow): PaymentRegistrationRow {
  return {
    id: r.enrollment_id ?? `unenrolled-${r.student.id}`,
    section_id: r.section?.id ?? null,
    students: r.student,
    sections: r.section,
    plan: r.plan,
    pendingVes: Number(r.pending_ves) || 0,
    pendingUsd: Number(r.pending_usd) || 0,
  };
}

interface RawFamilyChild {
  student: RawStudent;
  enrollment: { id: string; section_id: string | null; sections: RawSection | null } | null;
  plan: StudentPlan | null;
  pending_ves: number;
  pending_usd: number;
}

export interface RawFamilyPaymentRow {
  family: {
    id: string;
    user_id: string | null;
    father_last_name: string | null;
    mother_last_name: string | null;
    contact_phone: string | null;
    is_suspended: boolean | null;
  };
  display_name: string;
  email: string | null;
  children: RawFamilyChild[];
  pending_ves: number;
  pending_usd: number;
}

export interface FamilyPaymentChild {
  student: RawStudent;
  enrollment: RawFamilyChild["enrollment"];
  plan: StudentPlan | null;
}

export interface FamilyPaymentRow {
  family: RawFamilyPaymentRow["family"];
  /** Family surname already resolved: own → primary representative → "Sin apellidos". */
  displayName: string;
  email: string;
  children: FamilyPaymentChild[];
  pendingVes: number;
  pendingUsd: number;
  hasAnyPlan: boolean;
}

export function toFamilyPaymentRow(r: RawFamilyPaymentRow): FamilyPaymentRow {
  const children = (r.children ?? []).map((c) => ({ student: c.student, enrollment: c.enrollment, plan: c.plan }));
  return {
    family: r.family,
    displayName: r.display_name || "Sin apellidos",
    email: r.email ?? "",
    children,
    pendingVes: Number(r.pending_ves) || 0,
    pendingUsd: Number(r.pending_usd) || 0,
    hasAnyPlan: children.some((c) => !!c.plan),
  };
}

/** The pending amount of a row in the currency of the header switch. */
export function pendingIn(row: { pendingVes: number; pendingUsd: number }, currency: DisplayCurrency): number {
  return currency === "USD" ? row.pendingUsd : row.pendingVes;
}

import { sectionDisplayName } from "@/lib/gradeLevels";

/**
 * Inscripciones: arguments and result of the database function `get_enrollment_list_page`
 * (supabase/migrations/20261226120000_student_list_pages.sql).
 */

export type EnrollmentStatusFilter = "all" | "enrolled" | "pending";

export interface EnrollmentListFilters {
  search: string;
  status: EnrollmentStatusFilter;
  gradeLevel: string | null;
  sectionId: string | null;
}

/** A row of the Inscripciones list, as the page and the enrollment modal use it. */
export interface StudentWithEnrollment {
  id: string;
  document_id: string | null;
  photo_url: string | null;
  form_data: Record<string, string> | null;
  family_id: string;
  familyName: string;
  isEnrolled: boolean;
  enrollmentId?: string;
  enrollmentSection?: string;
  enrollmentType?: string;
  enrollmentGradeLevel?: string;
  enrollmentYear?: string;
}

interface EnrollmentListRow {
  id: string;
  document_id: string | null;
  photo_url: string | null;
  form_data: Record<string, string> | null;
  family_id: string;
  family_name: string | null;
  enrollment: {
    id: string;
    enrollment_type: string | null;
    section_id: string | null;
    section_name: string | null;
    grade_level: string | null;
    is_technical: boolean | null;
  } | null;
}

export interface EnrollmentListPage {
  total: number;
  enrolled: number;
  pending: number;
  rows: StudentWithEnrollment[];
}

/** RPC arguments. `limit` null asks for every match (export). */
export function enrollmentListArgs(
  schoolId: string,
  schoolYearId: string | null,
  filters: EnrollmentListFilters,
  limit: number | null,
  offset: number,
): Record<string, unknown> {
  return {
    _school_id: schoolId,
    _school_year_id: schoolYearId,
    _search: filters.search.trim() || null,
    _status: filters.status === "all" ? null : filters.status,
    _grade_level: filters.gradeLevel,
    _section_id: filters.gradeLevel ? filters.sectionId : null,
    _limit: limit,
    _offset: Math.max(0, offset),
  };
}

function toStudentWithEnrollment(row: EnrollmentListRow, yearRange: string): StudentWithEnrollment {
  const e = row.enrollment;
  return {
    id: row.id,
    document_id: row.document_id,
    photo_url: row.photo_url,
    form_data: row.form_data,
    family_id: row.family_id,
    familyName: row.family_name ?? "",
    isEnrolled: !!e,
    enrollmentId: e?.id,
    enrollmentSection: e ? sectionDisplayName({ name: e.section_name, is_technical: e.is_technical }) : undefined,
    enrollmentType: e ? e.enrollment_type || "" : undefined,
    enrollmentGradeLevel: e ? e.grade_level || "" : undefined,
    enrollmentYear: e ? yearRange : undefined,
  };
}

/** The function's jsonb mapped to list rows; `yearRange` labels the enrollments. */
export function parseEnrollmentListPage(data: unknown, yearRange: string): EnrollmentListPage {
  const value = (data ?? {}) as { total?: unknown; enrolled?: unknown; rows?: unknown };
  const total = Number(value.total ?? 0) || 0;
  const enrolled = Number(value.enrolled ?? 0) || 0;
  const rows = Array.isArray(value.rows) ? (value.rows as EnrollmentListRow[]) : [];
  return {
    total,
    enrolled,
    pending: Math.max(0, total - enrolled),
    rows: rows.map((r) => toStudentWithEnrollment(r, yearRange)),
  };
}

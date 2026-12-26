/**
 * Centro de Consultas › Búsqueda avanzada › Estudiantes: arguments and result of the database
 * function `get_student_search_page` (supabase/migrations/20261226120000_student_list_pages.sql).
 */

export interface StudentSearchFilters {
  /** School year whose enrollments decide grade and section; null for every year. */
  schoolYearId: string | null;
  search: string;
  gradeLevel: string | null;
  sectionId: string | null;
}

export interface StudentSearchFamily {
  father_last_name: string | null;
  mother_last_name: string | null;
  is_suspended: boolean | null;
  contact_phone: string | null;
  address: string | null;
}

export interface StudentSearchRow {
  id: string;
  document_id: string | null;
  photo_url: string | null;
  form_data: Record<string, unknown> | null;
  family_id: string | null;
  families: StudentSearchFamily | null;
}

export interface StudentSearchPage {
  total: number;
  rows: StudentSearchRow[];
}

/** RPC arguments. `limit` null asks for every match (export). */
export function studentSearchArgs(
  schoolId: string,
  filters: StudentSearchFilters,
  limit: number | null,
  offset: number,
): Record<string, unknown> {
  return {
    _school_id: schoolId,
    _school_year_id: filters.schoolYearId,
    _search: filters.search.trim() || null,
    _grade_level: filters.gradeLevel,
    _section_id: filters.gradeLevel ? filters.sectionId : null,
    _limit: limit,
    _offset: Math.max(0, offset),
  };
}

/** The function's jsonb, tolerant of a missing or partial answer. */
export function parseStudentSearchPage(data: unknown): StudentSearchPage {
  const value = (data ?? {}) as { total?: unknown; rows?: unknown };
  return {
    total: Number(value.total ?? 0) || 0,
    rows: Array.isArray(value.rows) ? (value.rows as StudentSearchRow[]) : [],
  };
}

import type { SearchFormType } from "@/lib/advancedSearch/columns";

/**
 * Centro de Consultas › Búsqueda avanzada: arguments and result of the database functions
 * `get_student_search_page`, `get_representative_search_page` and `get_teacher_search_page`
 * (supabase/migrations/20261226120000_student_list_pages.sql, 20261227120000_people_search_pages.sql).
 */

export interface AdvancedSearchFilters {
  search: string;
  /** Students: school year whose enrollments decide grade and section; null for every year. */
  schoolYearId: string | null;
  gradeLevel: string | null;
  sectionId: string | null;
  /** Representatives: only the primary ones (true) or the others (false); null for all. */
  isPrimary: boolean | null;
}

/** A row of any of the three tabs. */
export interface SearchPerson {
  id: string;
  document_id: string | null;
  photo_url: string | null;
  form_data: Record<string, unknown> | null;
  /** Representatives and teachers. */
  email?: string | null;
  phone?: string | null;
  /** Students and representatives. */
  family_id?: string | null;
  families?: { father_last_name: string | null; mother_last_name: string | null } | null;
  /** Representatives: names of the students of their family. */
  students?: string[];
  is_primary?: boolean;
}

export interface SearchPage {
  total: number;
  rows: SearchPerson[];
}

/** Function and arguments of a tab. `limit` null asks for every match (export). */
export function searchRequest(
  formType: SearchFormType,
  schoolId: string,
  filters: AdvancedSearchFilters,
  limit: number | null,
  offset = 0,
): { fn: string; args: Record<string, unknown> } {
  const common = {
    _school_id: schoolId,
    _search: filters.search.trim() || null,
    _limit: limit,
    _offset: Math.max(0, offset),
  };
  switch (formType) {
    case "student":
      return {
        fn: "get_student_search_page",
        args: {
          ...common,
          _school_year_id: filters.schoolYearId,
          _grade_level: filters.gradeLevel,
          _section_id: filters.gradeLevel ? filters.sectionId : null,
        },
      };
    case "representative":
      return { fn: "get_representative_search_page", args: { ...common, _is_primary: filters.isPrimary } };
    case "teacher":
      return { fn: "get_teacher_search_page", args: common };
  }
}

/** The function's jsonb, tolerant of a missing or partial answer. */
export function parseSearchPage(data: unknown): SearchPage {
  const value = (data ?? {}) as { total?: unknown; rows?: unknown };
  return {
    total: Number(value.total ?? 0) || 0,
    rows: Array.isArray(value.rows) ? (value.rows as SearchPerson[]) : [],
  };
}

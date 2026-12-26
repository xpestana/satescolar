import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formFieldColumns, STUDENT_NAME_FIELDS, withFormData } from "@/lib/schoolPeople";
import { studentNameFilter } from "@/lib/studentNameSearch";

export const LEDGER_PAGE_SIZE = 20;

export interface LedgerStudentRow {
  id: string;
  student_id: string;
  students: { id: string; document_id: string | null; form_data: Record<string, unknown> };
  sections: { name: string; grade_level: string; is_technical: boolean } | null;
}

/** One page of the students enrolled in the year, by surname, searched in the database. */
export function useStudentLedgerPage(
  schoolId: string | null | undefined,
  schoolYearId: string | null | undefined,
  search: string,
  page: number,
) {
  return useQuery({
    queryKey: ["enrolled-students-ledger", schoolId, schoolYearId, "page", search, page],
    enabled: !!schoolId && !!schoolYearId,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<{ total: number; rows: LedgerStudentRow[] }> => {
      const filter = studentNameFilter(search);
      if (search && !filter) return { total: 0, rows: [] };
      const from = (page - 1) * LEDGER_PAGE_SIZE;
      // sort_name travels because PostgREST only orders by embedded columns that are selected
      let query = supabase
        .from("enrollments")
        .select(
          `id, student_id, students!inner(id, document_id, sort_name, ${formFieldColumns(STUDENT_NAME_FIELDS)}), sections(name, grade_level, is_technical)` as "*",
          { count: "exact" },
        )
        .eq("school_id", schoolId as string)
        .eq("school_year_id", schoolYearId as string);
      if (filter) query = query.or(filter, { referencedTable: "students" });
      const { data, count, error } = await query
        .order("students(sort_name)" as "id")
        .order("id")
        .range(from, from + LEDGER_PAGE_SIZE - 1);
      if (error) throw error;
      const rows = (data ?? []) as unknown as LedgerStudentRow[];
      return {
        total: count ?? 0,
        rows: rows.map((r) => ({ ...r, students: withFormData(r.students, STUDENT_NAME_FIELDS) })),
      };
    },
  });
}

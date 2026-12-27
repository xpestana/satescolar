import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetch-all-rows";

export interface EnrollmentChartRow {
  enrollment_type: string | null;
  sections: { name: string | null; grade_level: string; is_technical: boolean | null } | null;
}

/**
 * Enrollments of a school year with their section, for the charts of the dashboard. The three
 * charts share this query (same key), and each one groups the rows its own way with `select`.
 */
export function useEnrollmentChartRows<T>(
  schoolId: string | null,
  schoolYearId: string | null,
  select: (rows: EnrollmentChartRow[]) => T,
) {
  return useQuery({
    queryKey: ["chart-enrollments", schoolId, schoolYearId],
    queryFn: () =>
      fetchAllRows<EnrollmentChartRow>((from, to) =>
        supabase
          .from("enrollments")
          .select("enrollment_type, sections(name, grade_level, is_technical)")
          .eq("school_id", schoolId as string)
          .eq("school_year_id", schoolYearId as string)
          .order("id")
          .range(from, to),
      ),
    select,
    enabled: !!schoolId && !!schoolYearId,
  });
}

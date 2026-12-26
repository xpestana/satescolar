import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { callRpc } from "@/lib/rpc";
import {
  parseStudentSearchPage,
  studentSearchArgs,
  type StudentSearchFilters,
  type StudentSearchPage,
} from "@/lib/studentLists/studentSearchPage";

/** Matching students from the database; `limit` null brings all of them (export). */
export async function fetchStudentSearchPage(
  schoolId: string,
  filters: StudentSearchFilters,
  limit: number | null,
  offset = 0,
): Promise<StudentSearchPage> {
  const { data, error } = await callRpc<unknown>(
    "get_student_search_page",
    studentSearchArgs(schoolId, filters, limit, offset),
  );
  if (error) throw error;
  return parseStudentSearchPage(data);
}

/**
 * One page of the Centro de Consultas student search. The database filters, sorts and pages, so
 * the screen only downloads what it shows. Under the "adv-search-records" prefix of the screen.
 */
export function useStudentSearchPage(
  schoolId: string | null | undefined,
  filters: StudentSearchFilters,
  page: number,
  pageSize: number,
  enabled = true,
) {
  return useQuery({
    queryKey: ["adv-search-records", schoolId, "student", "page", filters, page, pageSize],
    enabled: !!schoolId && enabled,
    placeholderData: keepPreviousData,
    queryFn: () => fetchStudentSearchPage(schoolId as string, filters, pageSize, (page - 1) * pageSize),
  });
}

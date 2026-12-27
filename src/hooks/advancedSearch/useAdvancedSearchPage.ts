import { useQuery } from "@tanstack/react-query";
import type { SearchFormType } from "@/lib/advancedSearch/columns";
import {
  parseSearchPage,
  searchRequest,
  type AdvancedSearchFilters,
  type SearchPage,
} from "@/lib/advancedSearch/searchPage";
import { callRpc } from "@/lib/rpc";

/** Matching people from the database; `limit` null brings all of them (export). */
export async function fetchAdvancedSearchPage(
  formType: SearchFormType,
  schoolId: string,
  filters: AdvancedSearchFilters,
  limit: number | null,
  offset = 0,
): Promise<SearchPage> {
  const { fn, args } = searchRequest(formType, schoolId, filters, limit, offset);
  const { data, error } = await callRpc<unknown>(fn, args);
  if (error) throw error;
  return parseSearchPage(data);
}

/**
 * One page of the advanced search. The database filters, sorts and pages, so the screen only
 * downloads what it shows. The previous page stays on screen meanwhile, except when the tab changes:
 * a representative would show under the columns of a teacher.
 */
export function useAdvancedSearchPage(
  formType: SearchFormType,
  schoolId: string | null | undefined,
  filters: AdvancedSearchFilters,
  page: number,
  pageSize: number,
) {
  const offset = (page - 1) * pageSize;
  return useQuery({
    queryKey: ["adv-search-records", schoolId, formType, searchRequest(formType, schoolId ?? "", filters, pageSize, offset).args],
    enabled: !!schoolId,
    placeholderData: (previous: SearchPage | undefined, query) => (query?.queryKey[2] === formType ? previous : undefined),
    queryFn: () => fetchAdvancedSearchPage(formType, schoolId as string, filters, pageSize, offset),
  });
}

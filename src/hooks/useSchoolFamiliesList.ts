import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  familySearchTotal,
  toFamilyListRow,
  type FamilyListFilters,
  type FamilyListRow,
  type FamilySearchRow,
} from "@/lib/families/familyListRows";

export interface FamiliesPage {
  rows: FamilyListRow[];
  total: number;
}

/**
 * One page of the school's families for `/registros/familias`. The database filters, sorts and
 * paginates (`search_school_families`), so a big school only sends the page being shown.
 * Under the "families" prefix so every `invalidateQueries({ queryKey: ["families"] })` refreshes it.
 */
export function useSchoolFamiliesPage(
  schoolId: string | null | undefined,
  filters: FamilyListFilters,
  page: number,
  pageSize: number,
) {
  return useQuery({
    queryKey: ["families", schoolId, "page", filters, page, pageSize],
    enabled: !!schoolId,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<FamiliesPage> => {
      const { data, error } = await supabase.rpc("search_school_families", {
        _school_id: schoolId as string,
        _name: filters.name.trim() || undefined,
        _email: filters.email.trim() || undefined,
        _status: filters.status,
        _limit: pageSize,
        _offset: (page - 1) * pageSize,
      });
      if (error) throw error;
      const rows = (data ?? []) as FamilySearchRow[];
      return { rows: rows.map(toFamilyListRow), total: familySearchTotal(rows) };
    },
  });
}

/** Counters of the page (families, representatives, students), independent of the search. */
export function useSchoolFamilyCounts(schoolId: string | null | undefined) {
  return useQuery({
    queryKey: ["families", schoolId, "counts"],
    enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("school_family_counts", { _school_id: schoolId as string });
      if (error) throw error;
      const counts = data?.[0];
      return {
        families: Number(counts?.families ?? 0),
        representatives: Number(counts?.representatives ?? 0),
        students: Number(counts?.students ?? 0),
      };
    },
  });
}

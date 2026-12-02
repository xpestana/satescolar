import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toFamilyOption, type FamilyOption } from "@/lib/families/familyOptions";
import type { FamilySearchRow } from "@/lib/families/familyListRows";

/** How many matches the family picker shows; the user narrows by typing. */
export const FAMILY_PICKER_LIMIT = 20;

export function schoolFamilyOptionsKey(schoolId: string | null | undefined) {
  return ["school-family-options", schoolId] as const;
}

/**
 * Families matching `query` (account email or surnames/member names) for the family picker of
 * Editar Estudiante / Editar Representante. The database searches (`search_school_families`).
 */
export function useFamilySearchOptions(schoolId: string | null | undefined, query: string, enabled = true) {
  return useQuery({
    queryKey: [...schoolFamilyOptionsKey(schoolId), "search", query],
    enabled: !!schoolId && enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async (): Promise<FamilyOption[]> => {
      const { data, error } = await supabase.rpc("search_school_families", {
        _school_id: schoolId as string,
        _query: query.trim() || undefined,
        _limit: FAMILY_PICKER_LIMIT,
      });
      if (error) throw error;
      return ((data ?? []) as FamilySearchRow[]).map(toFamilyOption);
    },
  });
}

/** One family as a picker option (to label the current or selected family). */
export function useFamilyOption(schoolId: string | null | undefined, familyId: string | null | undefined) {
  return useQuery({
    queryKey: [...schoolFamilyOptionsKey(schoolId), "one", familyId],
    enabled: !!schoolId && !!familyId,
    staleTime: 30_000,
    queryFn: async (): Promise<FamilyOption | null> => {
      const { data, error } = await supabase.rpc("search_school_families", {
        _school_id: schoolId as string,
        _family_id: familyId as string,
        _limit: 1,
      });
      if (error) throw error;
      const row = (data ?? [])[0] as FamilySearchRow | undefined;
      return row ? toFamilyOption(row) : null;
    },
  });
}

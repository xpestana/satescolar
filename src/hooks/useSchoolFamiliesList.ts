import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import { invokeEdgeFunction } from "@/lib/invokeEdgeFunction";
import { fetchRepresentativeUserIds } from "@/lib/families/representativeAccounts";
import {
  buildFamilyListRows,
  type FamilyListFamily,
  type FamilyListPerson,
  type FamilyListRow,
} from "@/lib/families/familyListRows";

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

// Typed as plain `string`: the embedded filters make the select-string type inference too deep.
const FAMILIES_SELECT: string =
  "id, user_id, father_last_name, mother_last_name, contact_phone, address, is_suspended, created_at, family_schools!inner(school_id)";
const NAME_KEYS = "primer_nombre:form_data->>primer_nombre, primer_apellido:form_data->>primer_apellido";
const REPRESENTATIVES_SELECT: string = `family_id, ${NAME_KEYS}, families!inner(family_schools!inner(school_id))`;
const STUDENTS_SELECT: string = `id, family_id, ${NAME_KEYS}, families!inner(family_schools!inner(school_id))`;

/** Under the "families" prefix so every `invalidateQueries({ queryKey: ["families"] })` refreshes it. */
export function schoolFamiliesListKey(schoolId: string | null | undefined) {
  return ["families", schoolId, "all"] as const;
}

export function schoolFamiliesEmailsKey(schoolId: string | null | undefined, accountsSignature = "") {
  return ["families", schoolId, "emails", accountsSignature] as const;
}

/** Short signature of the account list, so adding or removing a family reloads the emails. */
function accountsSignature(userIds: string[]): string {
  let hash = 0;
  for (const id of [...userIds].sort()) {
    for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return `${userIds.length}:${hash}`;
}

/**
 * Every family of the school for `/registros/familias` (representative accounts only), with its
 * representatives and students. The page filters and paginates these rows in the browser.
 */
export function useSchoolFamiliesList(schoolId: string | null | undefined) {
  return useQuery({
    queryKey: schoolFamiliesListKey(schoolId),
    enabled: !!schoolId,
    queryFn: async (): Promise<FamilyListRow[]> => {
      const families = await fetchAllRows<FamilyListFamily>((from, to) =>
        supabase
          .from("families")
          .select(FAMILIES_SELECT)
          .eq("family_schools.school_id", schoolId as string)
          .order("id")
          .range(from, to) as unknown as Page<FamilyListFamily>,
      );
      if (families.length === 0) return [];

      const representativeUsers = await fetchRepresentativeUserIds(families.map((f) => f.user_id));
      const schoolFamilies = families.filter((f) => representativeUsers.has(f.user_id));
      if (schoolFamilies.length === 0) return [];

      const [representatives, students] = await Promise.all([
        fetchAllRows<FamilyListPerson>((from, to) =>
          supabase
            .from("representatives")
            .select(REPRESENTATIVES_SELECT)
            .eq("families.family_schools.school_id", schoolId as string)
            .order("created_at")
            .order("id")
            .range(from, to) as unknown as Page<FamilyListPerson>,
        ),
        fetchAllRows<FamilyListPerson>((from, to) =>
          supabase
            .from("students")
            .select(STUDENTS_SELECT)
            .eq("families.family_schools.school_id", schoolId as string)
            .order("created_at")
            .order("id")
            .range(from, to) as unknown as Page<FamilyListPerson>,
        ),
      ]);

      return buildFamilyListRows(schoolFamilies, representatives, students);
    },
  });
}

/** Account emails (`user_id → email`) of the families, loaded after the rows. */
export function useSchoolFamiliesEmails(schoolId: string | null | undefined, rows: FamilyListRow[] | undefined) {
  const userIds = useMemo(() => [...new Set((rows ?? []).map((r) => r.user_id).filter(Boolean))], [rows]);
  const signature = useMemo(() => accountsSignature(userIds), [userIds]);
  return useQuery({
    queryKey: schoolFamiliesEmailsKey(schoolId, signature),
    enabled: !!schoolId && userIds.length > 0,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Record<string, string>> => {
      const result = await invokeEdgeFunction<{ emails?: Record<string, string> }>(
        "get-user-emails",
        { user_ids: userIds },
        "No se pudieron cargar los correos de las familias",
      );
      return result.emails ?? {};
    },
  });
}

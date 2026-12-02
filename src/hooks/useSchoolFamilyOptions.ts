import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import { invokeEdgeFunction } from "@/lib/invokeEdgeFunction";
import { buildFamilyOptions, type FamilyOption } from "@/lib/families/familyOptions";
import { fetchRepresentativeUserIds } from "@/lib/families/representativeAccounts";

interface FamilyRow {
  id: string;
  user_id: string;
  father_last_name: string | null;
  mother_last_name: string | null;
}

interface PersonRow {
  family_id: string;
  is_primary?: boolean | null;
  primer_apellido: string | null;
  segundo_apellido: string | null;
}

/** Only the surname keys of `form_data`: the picker does not need the whole JSON. */
const SURNAME_KEYS = "primer_apellido:form_data->>primer_apellido, segundo_apellido:form_data->>segundo_apellido";
// Typed as plain `string`: the embedded filters make the select-string type inference too deep.
const REPRESENTATIVES_SELECT: string = `family_id, is_primary, ${SURNAME_KEYS}, families!inner(family_schools!inner(school_id))`;
const STUDENTS_SELECT: string = `family_id, ${SURNAME_KEYS}, student_schools!inner(school_id)`;

export function schoolFamilyOptionsKey(schoolId: string | null | undefined) {
  return ["school-family-options", schoolId] as const;
}

/**
 * Every family of the school (representative accounts, as in "Familias") as `email — Apellidos`
 * options for the family picker of Editar Estudiante / Editar Representante.
 */
export function useSchoolFamilyOptions(schoolId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: schoolFamilyOptionsKey(schoolId),
    enabled: !!schoolId && enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<FamilyOption[]> => {
      const families = await fetchAllRows<FamilyRow>((from, to) =>
        supabase
          .from("families")
          .select("id, user_id, father_last_name, mother_last_name, family_schools!inner(school_id)")
          .eq("family_schools.school_id", schoolId as string)
          .order("id")
          .range(from, to) as unknown as PromiseLike<{ data: FamilyRow[] | null; error: { message: string } | null }>,
      );
      if (families.length === 0) return [];

      // Same rule as the Familias list: only accounts that are representatives.
      const representativeUsers = await fetchRepresentativeUserIds(families.map((f) => f.user_id));
      const schoolFamilies = families.filter((f) => representativeUsers.has(f.user_id));
      if (schoolFamilies.length === 0) return [];

      const [representatives, students, emailsResult] = await Promise.all([
        fetchAllRows<PersonRow>((from, to) =>
          supabase
            .from("representatives")
            .select(REPRESENTATIVES_SELECT)
            .eq("families.family_schools.school_id", schoolId as string)
            .order("id")
            .range(from, to) as unknown as PromiseLike<{ data: PersonRow[] | null; error: { message: string } | null }>,
        ),
        fetchAllRows<PersonRow>((from, to) =>
          supabase
            .from("students")
            .select(STUDENTS_SELECT)
            .eq("student_schools.school_id", schoolId as string)
            .order("id")
            .range(from, to) as unknown as PromiseLike<{ data: PersonRow[] | null; error: { message: string } | null }>,
        ),
        invokeEdgeFunction<{ emails?: Record<string, string> }>(
          "get-user-emails",
          { user_ids: [...new Set(schoolFamilies.map((f) => f.user_id))] },
          "No se pudieron cargar los correos de las familias",
        ),
      ]);

      const asFormData = (p: PersonRow) => ({
        primer_apellido: p.primer_apellido,
        segundo_apellido: p.segundo_apellido,
      });

      return buildFamilyOptions(
        schoolFamilies,
        representatives.map((r) => ({ family_id: r.family_id, is_primary: r.is_primary ?? false, form_data: asFormData(r) })),
        students.map((s) => ({ family_id: s.family_id, form_data: asFormData(s) })),
        emailsResult.emails ?? {},
      );
    },
  });
}

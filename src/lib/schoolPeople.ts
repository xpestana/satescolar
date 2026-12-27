import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetch-all-rows";

/**
 * Families, representatives and students of a whole school, for the screens that need everybody
 * (bulk email, payments report). The school is filtered with an inner join, never with a list of
 * ids: past ~660 ids the URL is too long and the request fails (docs/RENDIMIENTO.md, H3). Rows are
 * read in blocks of 1,000 and only the form fields these screens use travel.
 */

/** What `fetchAllRows` expects of a page; used to type embedded selects. */
export type PageOf<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

export interface SchoolFamily {
  id: string;
  user_id: string | null;
  father_last_name: string | null;
  mother_last_name: string | null;
}

export interface SchoolRepresentative {
  family_id: string;
  is_primary: boolean | null;
  email: string | null;
  form_data: Record<string, unknown>;
}

export interface SchoolStudent {
  id: string;
  document_id: string | null;
  family_id: string | null;
  form_data: Record<string, unknown>;
  families: Pick<SchoolFamily, "id" | "father_last_name" | "mother_last_name"> | null;
}

export const STUDENT_NAME_FIELDS = ["primer_nombre", "segundo_nombre", "primer_apellido", "segundo_apellido"];
/** Names, the older surname keys (see familyDisplayName.ts) and the fallback email. */
const REPRESENTATIVE_FIELDS = [...STUDENT_NAME_FIELDS, "last_name", "apellido", "correo_electronico"];

/** PostgREST columns that read single fields of `form_data` instead of the whole form. */
export function formFieldColumns(fields: readonly string[]): string {
  return fields.map((f) => `fd_${f}:form_data->>${f}`).join(", ");
}

/** Puts the columns of `formFieldColumns` back in `form_data`, without the empty ones. */
export function withFormData<T extends object>(
  row: T,
  fields: readonly string[],
): Omit<T, `fd_${string}`> & { form_data: Record<string, unknown> } {
  const rest = { ...row } as Record<string, unknown>;
  const formData: Record<string, unknown> = {};
  for (const field of fields) {
    const value = rest[`fd_${field}`];
    delete rest[`fd_${field}`];
    if (value !== null && value !== undefined) formData[field] = value;
  }
  return { ...rest, form_data: formData } as Omit<T, `fd_${string}`> & { form_data: Record<string, unknown> };
}

export function fetchSchoolFamilies(schoolId: string): Promise<SchoolFamily[]> {
  return fetchAllRows<SchoolFamily>((from, to) =>
    supabase
      .from("families")
      .select("id, user_id, father_last_name, mother_last_name, family_schools!inner()")
      .eq("family_schools.school_id", schoolId)
      .order("id")
      .range(from, to) as unknown as PageOf<SchoolFamily>,
  );
}

export async function fetchSchoolRepresentatives(schoolId: string): Promise<SchoolRepresentative[]> {
  const rows = await fetchAllRows<Omit<SchoolRepresentative, "form_data">>((from, to) =>
    supabase
      .from("representatives")
      .select(`family_id, is_primary, email, ${formFieldColumns(REPRESENTATIVE_FIELDS)}, families!inner(family_schools!inner())`)
      .eq("families.family_schools.school_id", schoolId)
      .order("created_at")
      .order("id")
      .range(from, to) as unknown as PageOf<Omit<SchoolRepresentative, "form_data">>,
  );
  return rows.map((r) => withFormData(r, REPRESENTATIVE_FIELDS));
}

/** Every student of the school, enrolled or not, with the surnames of the family. */
export async function fetchSchoolStudents(schoolId: string): Promise<SchoolStudent[]> {
  const rows = await fetchAllRows<Omit<SchoolStudent, "form_data">>((from, to) =>
    supabase
      .from("students")
      .select(`id, document_id, family_id, ${formFieldColumns(STUDENT_NAME_FIELDS)}, families(id, father_last_name, mother_last_name), student_schools!inner()`)
      .eq("student_schools.school_id", schoolId)
      .order("id")
      .range(from, to) as unknown as PageOf<Omit<SchoolStudent, "form_data">>,
  );
  return rows.map((r) => withFormData(r, STUDENT_NAME_FIELDS));
}

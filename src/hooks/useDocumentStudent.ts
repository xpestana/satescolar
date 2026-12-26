import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formFieldColumns, withFormData } from "@/lib/schoolPeople";
import { studentNameFilter } from "@/lib/studentNameSearch";

const MAX_OPTIONS = 10;
const OPTION_FIELDS = ["primer_nombre", "primer_apellido"];

export interface DocumentStudentOption {
  id: string;
  document_id: string | null;
  form_data: Record<string, unknown>;
}

/** First 10 students of the school whose name or document match, searched in the database. */
export function useDocumentStudentOptions(schoolId: string | null | undefined, search: string) {
  const filter = studentNameFilter(search);
  return useQuery({
    queryKey: ["doc-builder-students", schoolId, "options", filter],
    enabled: !!schoolId && !!filter,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<DocumentStudentOption[]> => {
      const { data, error } = await supabase
        .from("students")
        .select(`id, document_id, ${formFieldColumns(OPTION_FIELDS)}, student_schools!inner()` as "id, document_id")
        .eq("student_schools.school_id" as "id", schoolId as string)
        .or(filter as string)
        .order("sort_name" as "id")
        .order("id")
        .limit(MAX_OPTIONS);
      if (error) throw error;
      return (data ?? []).map((r) => withFormData(r, OPTION_FIELDS));
    },
  });
}

/** The chosen student with the family and representatives, for the variables of the document. */
export function useDocumentStudent(schoolId: string | null | undefined, studentId: string | null) {
  return useQuery({
    queryKey: ["doc-builder-students", schoolId, "selected", studentId],
    enabled: !!schoolId && !!studentId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, document_id, form_data, families(father_last_name, mother_last_name, contact_phone, address, representatives(id, document_id, phone, form_data, is_primary))")
        .eq("id", studentId as string)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

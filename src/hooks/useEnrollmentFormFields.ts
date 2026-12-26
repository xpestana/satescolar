import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { RequirableFormField } from "@/lib/enrollment-completeness";

export interface EnrollmentFormField extends RequirableFormField {
  field_label: string;
}

/**
 * Student and representative form fields of a school, with what the completeness rule needs.
 * Shared by the enroll modal and the Inscripciones list so both judge "datos completos" alike.
 */
export function useEnrollmentFormFields(schoolId: string | null | undefined) {
  return useQuery({
    queryKey: ["all-form-fields-enroll", schoolId],
    enabled: !!schoolId,
    queryFn: async (): Promise<EnrollmentFormField[]> => {
      const { data, error } = await supabase
        .from("form_fields")
        .select("field_name, field_label, form_type, is_required, is_visible")
        .eq("school_id", schoolId as string)
        .in("form_type", ["student", "representative"])
        .order("field_order");
      if (error) throw error;
      return data ?? [];
    },
  });
}

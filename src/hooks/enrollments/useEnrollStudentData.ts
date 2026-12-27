import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEnrollmentFormFields } from "@/hooks/useEnrollmentFormFields";
import { checkStudentCompleteness } from "@/lib/enrollment-completeness";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

const DEFAULT_SUMMARY_FIELDS = [
  { name: "primer_nombre", label: "Primer Nombre" },
  { name: "segundo_nombre", label: "Segundo Nombre" },
  { name: "primer_apellido", label: "Primer Apellido" },
  { name: "segundo_apellido", label: "Segundo Apellido" },
  { name: "fecha_nacimiento", label: "Fecha de Nacimiento" },
  { name: "genero", label: "Género" },
  { name: "nivel_grado", label: "Grado" },
];

/** What the enroll modal shows of a student: summary fields, missing data and primary representative. */
export function useEnrollStudentData(student: StudentWithEnrollment, schoolId: string) {
  const { data: displayConfig = [] } = useQuery({
    queryKey: ["enrollment-display-config", schoolId, "visible"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollment_display_config")
        .select("field_name, field_label")
        .eq("school_id", schoolId)
        .eq("is_visible", true)
        .order("display_order");
      if (error) throw error;
      return data;
    },
  });

  // Only to know whether the planilla has an "Observaciones" section
  const { data: planillaSections = [] } = useQuery({
    queryKey: ["enrollment-planilla-sections", schoolId, "titles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollment_planilla_sections")
        .select("title")
        .eq("school_id", schoolId);
      if (error) throw error;
      return data;
    },
  });

  const { data: formFields } = useEnrollmentFormFields(schoolId);
  const { data: primaryRep } = useQuery({
    queryKey: ["primary-rep-modal", student.family_id],
    enabled: !!student.family_id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("representatives")
        .select("id, form_data, photo_url")
        .eq("family_id", student.family_id)
        .eq("is_primary", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // Same rule as the list colors. null while loading: until then nobody knows if data is missing
  const loaded = formFields !== undefined && (!student.family_id || primaryRep !== undefined);
  const completeness = loaded
    ? checkStudentCompleteness(
        formFields,
        student,
        primaryRep
          ? { form_data: primaryRep.form_data as Record<string, unknown> | null, photo_url: primaryRep.photo_url }
          : null,
      )
    : null;

  /** Labels of `student:campo` keys, separated by commas. */
  const fieldLabels = (keys: readonly string[]) =>
    keys
      .map((key) => {
        const [type, ...rest] = key.split(":");
        const name = rest.join(":");
        return (
          formFields?.find((f) => f.form_type === type && f.field_name === name)?.field_label ||
          name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
        );
      })
      .join(", ");

  return {
    summaryFields:
      displayConfig.length > 0
        ? displayConfig.map((d) => ({ name: d.field_name, label: d.field_label }))
        : DEFAULT_SUMMARY_FIELDS,
    hasObservations: planillaSections.some((s) => /observaci[oó]n/i.test(s.title ?? "")),
    primaryRepId: primaryRep?.id,
    completeness,
    missingStudent: fieldLabels(completeness?.missingStudentFields ?? []),
    missingRepresentative: fieldLabels(completeness?.missingRepresentativeFields ?? []),
  };
}

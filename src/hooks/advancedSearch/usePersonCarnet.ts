import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCarnetConfig } from "@/hooks/useCarnetConfig";
import { usePdfSchoolBranding } from "@/hooks/usePdfSchoolBranding";
import type { SearchFormType } from "@/lib/advancedSearch/columns";
import type { SearchPerson } from "@/lib/advancedSearch/searchPage";
import { downloadCarnet } from "@/lib/export-utils";
import { studentFullName } from "@/lib/studentName";

const CARNET_ROLES: Record<SearchFormType, "ESTUDIANTE" | "REPRESENTANTE" | "DOCENTE"> = {
  student: "ESTUDIANTE",
  representative: "REPRESENTANTE",
  teacher: "DOCENTE",
};

const optionalNumber = (value: unknown) => (value ? Number(value) : undefined);

/** Downloads the ID card of a student, representative or teacher with the school's design. */
export function usePersonCarnet(schoolId: string | null | undefined) {
  const { data: config } = useCarnetConfig(schoolId);
  const { school } = usePdfSchoolBranding(schoolId);
  const { data: activeYearLabel } = useQuery({
    queryKey: ["active-school-year", schoolId, "label"],
    enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("school_years")
        .select("year_range")
        .eq("school_id", schoolId!)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data?.year_range || "Sin definir";
    },
  });

  return async (person: SearchPerson, formType: SearchFormType) => {
    try {
      const { data: token, error } = await supabase
        .from("attendance_tokens")
        .select("token")
        .eq("entity_type", formType)
        .eq("entity_id", person.id)
        .maybeSingle();
      if (error) throw error;

      await downloadCarnet({
        personName: studentFullName(person.form_data),
        documentId: person.document_id || String(person.form_data?.documento ?? ""),
        role: CARNET_ROLES[formType],
        photoUrl: person.photo_url || undefined,
        schoolName: school?.name || "Institución",
        schoolLocation: [school?.cities?.name, school?.states?.name].filter(Boolean).join(", "),
        schoolLogoUrl: school?.logo_url || undefined,
        schoolYear: activeYearLabel || "Sin definir",
        primaryColor: config?.primary_color || undefined,
        secondaryColor: config?.secondary_color || undefined,
        watermarkUrl: config?.watermark_url || undefined,
        watermarkOpacity: optionalNumber(config?.watermark_opacity),
        watermarkSize: optionalNumber(config?.watermark_size),
        layoutConfig: (config?.layout_config as Parameters<typeof downloadCarnet>[0]["layoutConfig"]) || undefined,
        attendanceToken: token?.token || undefined,
      });
    } catch (err) {
      console.error("Error downloading carnet:", err);
      toast.error("No se pudo descargar el carnet. Intente nuevamente.");
    }
  };
}

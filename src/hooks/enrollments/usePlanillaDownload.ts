import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePdfSchoolBranding } from "@/hooks/usePdfSchoolBranding";
import { downloadPlanillaInscripcion, type PlanillaData } from "@/lib/export-utils";
import { buildGeoCacheFromFormData } from "@/lib/geo-resolve";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

/** Everything the enrollment form of a student prints, besides the student and the school. */
async function fetchPlanillaParts(student: StudentWithEnrollment, schoolId: string, schoolYearId: string | null) {
  let enrollment = supabase
    .from("enrollments")
    .select("*, sections(*)")
    .eq("student_id", student.id)
    .eq("school_id", schoolId);
  if (schoolYearId) enrollment = enrollment.eq("school_year_id", schoolYearId);

  const [family, representative, sections, config, enrolled, formFields, blocks] = await Promise.all([
    supabase
      .from("families")
      .select("*, states(name), municipalities(name), cities(name), parishes(name)")
      .eq("id", student.family_id)
      .single(),
    // The primary representative or, without one, the first registered
    supabase
      .from("representatives")
      .select("*")
      .eq("family_id", student.family_id)
      .order("is_primary", { ascending: false, nullsFirst: false })
      .order("created_at")
      .limit(1)
      .maybeSingle(),
    supabase.from("enrollment_planilla_sections").select("*").eq("school_id", schoolId).order("display_order"),
    supabase.from("planilla_general_config").select("*").eq("school_id", schoolId).maybeSingle(),
    enrollment.limit(1).maybeSingle(),
    supabase
      .from("form_fields")
      .select("field_name, field_label, form_type")
      .eq("school_id", schoolId)
      .in("form_type", ["student", "representative"]),
    supabase.from("planilla_signature_blocks").select("*").eq("school_id", schoolId).order("display_order"),
  ]);
  const failed = [family, representative, sections, config, enrolled, formFields, blocks].find((r) => r.error);
  if (failed?.error) throw failed.error;

  return {
    family: family.data!,
    representative: representative.data,
    sections: sections.data ?? [],
    config: config.data,
    enrollment: enrolled.data,
    formFields: formFields.data ?? [],
    blocks: blocks.data ?? [],
  };
}

/** Downloads the enrollment form (planilla) of a student. */
export function usePlanillaDownload(
  schoolId: string | null | undefined,
  year: { id: string; year_range: string } | null,
) {
  const { school } = usePdfSchoolBranding(schoolId);

  return async (student: StudentWithEnrollment) => {
    if (!school || !schoolId) return;
    try {
      toast.info("Generando planilla...");
      const parts = await fetchPlanillaParts(student, schoolId, year?.id ?? null);
      const { family, representative, enrollment } = parts;
      const geoCache = await buildGeoCacheFromFormData([
        student.form_data ?? {},
        (representative?.form_data ?? {}) as Record<string, unknown>,
        family as Record<string, unknown>,
      ]);

      await downloadPlanillaInscripcion({
        student: { ...student, form_data: student.form_data ?? {} },
        representative,
        family,
        school,
        schoolGeo: {
          state: family.states?.name || school.states?.name,
          municipality: family.municipalities?.name || school.municipalities?.name,
          city: family.cities?.name || school.cities?.name,
          parish: family.parishes?.name || school.parishes?.name,
        },
        sections: parts.sections,
        generalConfig: parts.config,
        schoolYear: year?.year_range || "2024-2025",
        enrollment,
        enrollmentSection: enrollment?.sections,
        formFields: parts.formFields,
        geoCache,
        signatureBlocks: parts.blocks as unknown as PlanillaData["signatureBlocks"],
      });
    } catch (err) {
      console.error("Error generating planilla:", err);
      toast.error("Error al generar la planilla");
    }
  };
}

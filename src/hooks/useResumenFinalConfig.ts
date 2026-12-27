import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import { useSchoolId } from "@/hooks/useSchoolId";
import { rowsPerPartFor } from "@/lib/resumen-final-level";

export interface ResumenFinalConfigRow {
  id?: string;
  school_id: string;
  school_year_id: string;
  section_id: string;
  parte: number;
  /** Bachillerato: "31059" | "31060". Primaria: código libre (por defecto 21000). */
  tipo_planilla: string;
  observaciones: string;
  nombre_profesor: string;
  cedula_profesor: string;
  /** ISO "YYYY-MM-DD"; null = por defecto 31-07 del año de cierre. */
  fecha_remision: string | null;
  /** Número de registro libre, centrado al pie de la planilla. */
  numero_registro: string;
}

/** Campos editables de una parte. `fecha_remision` "" = la de por defecto. */
export interface SectionPartConfig {
  tipo_planilla: string;
  observaciones: string;
  nombre_profesor: string;
  cedula_profesor: string;
  fecha_remision: string;
  numero_registro: string;
}

export interface SectionPart {
  section: {
    id: string;
    grade_level: string;
    name: string;
    is_technical?: boolean;
  };
  parte: number;
  studentCount: number;
  totalParts: number;
  config: SectionPartConfig | null;
}

function calcParts(studentCount: number, gradeLevel: string): number {
  return Math.max(1, Math.ceil(studentCount / rowsPerPartFor(gradeLevel)));
}

const ALL_GRADE_ORDER = [
  "pre_maternal", "maternal",
  "i_nivel", "ii_nivel", "iii_nivel",
  "1_grado", "2_grado", "3_grado", "4_grado", "5_grado", "6_grado",
  "1_ano", "2_ano", "3_ano", "4_ano", "5_ano", "6_ano",
];

export function useResumenFinalConfig(schoolYearId: string) {
  const { schoolId } = useSchoolId();
  const qc = useQueryClient();

  // All sections with enrollment counts for the selected year
  const { data: sectionParts = [], isLoading } = useQuery({
    queryKey: ["resumen-final-sections", schoolId, schoolYearId],
    queryFn: async () => {
      if (!schoolId || !schoolYearId) return [];

      // Fetch all sections for this school
      const { data: sections, error: sectionsError } = await supabase
        .from("sections")
        .select("id, grade_level, name, is_technical")
        .eq("school_id", schoolId);
      if (sectionsError) throw sectionsError;
      if (!sections?.length) return [];

      // Fetch enrollment counts for selected year
      const enrollments = await fetchAllRows((from, to) =>
        supabase
          .from("enrollments")
          .select("section_id")
          .eq("school_id", schoolId)
          .eq("school_year_id", schoolYearId)
          .order("id")
          .range(from, to),
      );

      const countMap = new Map<string, number>();
      enrollments.forEach((e) => {
        countMap.set(e.section_id, (countMap.get(e.section_id) ?? 0) + 1);
      });

      // Fetch existing configs for this year
      const { data: configs, error: configError } = await supabase
        .from("resumen_final_config")
        .select("*")
        .eq("school_id", schoolId)
        .eq("school_year_id", schoolYearId);
      if (configError) throw configError;

      const configMap = new Map<string, ResumenFinalConfigRow>();
      configs?.forEach((c) => {
        configMap.set(`${c.section_id}__${c.parte}`, c as ResumenFinalConfigRow);
      });

      // Build sectionParts — only include sections with ≥1 enrolled student
      const result: SectionPart[] = [];
      for (const section of sections) {
        const count = countMap.get(section.id) ?? 0;
        if (count === 0) continue;

        const totalParts = calcParts(count, section.grade_level);
        for (let parte = 1; parte <= totalParts; parte++) {
          const raw = configMap.get(`${section.id}__${parte}`);
          result.push({
            section,
            parte,
            studentCount: count,
            totalParts,
            config: raw
              ? {
                  tipo_planilla: raw.tipo_planilla,
                  observaciones: raw.observaciones,
                  nombre_profesor: raw.nombre_profesor,
                  cedula_profesor: raw.cedula_profesor,
                  fecha_remision: raw.fecha_remision ?? "",
                  numero_registro: raw.numero_registro ?? "",
                }
              : null,
          });
        }
      }

      // Sort by grade level order → section name → parte
      result.sort((a, b) => {
        const iA = ALL_GRADE_ORDER.indexOf(a.section.grade_level);
        const iB = ALL_GRADE_ORDER.indexOf(b.section.grade_level);
        if (iA !== iB) return iA - iB;
        const nameComp = a.section.name.localeCompare(b.section.name);
        if (nameComp !== 0) return nameComp;
        return a.parte - b.parte;
      });

      return result;
    },
    enabled: !!schoolId && !!schoolYearId,
  });

  const saveConfig = useMutation({
    mutationFn: async (payload: Omit<ResumenFinalConfigRow, "id"> | Omit<ResumenFinalConfigRow, "id">[]) => {
      const { error } = await supabase
        .from("resumen_final_config")
        .upsert(Array.isArray(payload) ? payload : [payload], {
          onConflict: "school_id,school_year_id,section_id,parte",
        });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["resumen-final-sections", schoolId, schoolYearId] });
    },
  });

  return { sectionParts, isLoading, saveConfig, schoolId };
}

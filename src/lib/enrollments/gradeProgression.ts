import { GRADE_LABELS } from "@/lib/gradeLevels";

/** Grade a student moves to the next school year. */
const NEXT_GRADE: Record<string, string> = {
  pre_maternal: "maternal",
  maternal: "i_nivel",
  i_nivel: "ii_nivel",
  ii_nivel: "iii_nivel",
  iii_nivel: "1_grado",
  "1_grado": "2_grado",
  "2_grado": "3_grado",
  "3_grado": "4_grado",
  "4_grado": "5_grado",
  "5_grado": "6_grado",
  "6_grado": "1_ano",
  "1_ano": "2_ano",
  "2_ano": "3_ano",
  "3_ano": "4_ano",
  "4_ano": "5_ano",
  "5_ano": "6_ano",
};

export const ENROLLMENT_TYPES = [
  "Regular",
  "Becado",
  "Regular con materia pendiente",
  "Nuevo Ingreso",
  "Propedéutico",
  "Repitiente",
];

const LABEL_TO_GRADE = Object.fromEntries(Object.entries(GRADE_LABELS).map(([grade, label]) => [label, grade]));

export interface SectionOption {
  id: string;
  name: string;
  grade_level: string;
  is_technical?: boolean | null;
}

/**
 * Sections offered to enroll a student: those of their grade and of the next one, or all of them
 * when the grade is unknown. `suggestedId` is the first section of the next grade, for a new
 * enrollment. The grade is the text of `nivel_grado` in the form ("1er Grado").
 */
export function enrollmentSections<T extends SectionOption>(
  sections: readonly T[],
  nivelGrado: string | undefined,
): { options: T[]; suggestedId: string } {
  if (!nivelGrado) return { options: [...sections], suggestedId: "" };
  const grade = LABEL_TO_GRADE[nivelGrado] ?? nivelGrado;
  const next = NEXT_GRADE[grade];
  return {
    options: sections.filter((s) => s.grade_level === grade || (!!next && s.grade_level === next)),
    suggestedId: (next && sections.find((s) => s.grade_level === next)?.id) || "",
  };
}

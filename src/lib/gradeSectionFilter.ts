import { gradeLabel, sectionDisplayName } from "@/lib/gradeLevels";

/** Value of the "all grades" / "all sections" option. */
export const ALL_FILTER = "all";

export interface GradeSectionFilterValue {
  gradeLevel: string;
  sectionId: string;
}

export const EMPTY_GRADE_SECTION_FILTER: GradeSectionFilterValue = {
  gradeLevel: ALL_FILTER,
  sectionId: ALL_FILTER,
};

export interface FilterSection {
  id: string;
  name: string;
  grade_level: string;
  is_technical?: boolean | null;
}

export interface FilterOption {
  value: string;
  label: string;
}

export interface GradeOptionGroup {
  label: string;
  options: FilterOption[];
}

const GRADE_GROUPS: { label: string; grades: string[] }[] = [
  { label: "Preescolar / Maternal", grades: ["pre_maternal", "maternal", "i_nivel", "ii_nivel", "iii_nivel", "inicial"] },
  { label: "Primaria", grades: ["1_grado", "2_grado", "3_grado", "4_grado", "5_grado", "6_grado", "primaria"] },
  { label: "Bachillerato", grades: ["1_ano", "2_ano", "3_ano", "4_ano", "5_ano", "6_ano", "media_general", "media_tecnica"] },
];

/** Grades that have at least one section at the school, grouped by stage and in school order. */
export function buildGradeOptionGroups(sections: readonly FilterSection[]): GradeOptionGroup[] {
  const present = new Set(sections.map((s) => s.grade_level));
  const known = new Set(GRADE_GROUPS.flatMap((g) => g.grades));
  const groups = GRADE_GROUPS.map((group) => ({
    label: group.label,
    options: group.grades.filter((g) => present.has(g)).map((g) => ({ value: g, label: gradeLabel(g) })),
  }));
  const others = [...present].filter((g) => !known.has(g)).sort();
  if (others.length > 0) {
    groups.push({ label: "Otros", options: others.map((g) => ({ value: g, label: gradeLabel(g) })) });
  }
  return groups.filter((g) => g.options.length > 0);
}

/** Sections of one grade by letter, each técnica right after its regular twin. Empty for "all". */
export function buildSectionOptions(sections: readonly FilterSection[], gradeLevel: string): FilterOption[] {
  if (gradeLevel === ALL_FILTER) return [];
  return sections
    .filter((s) => s.grade_level === gradeLevel)
    .sort((a, b) => a.name.localeCompare(b.name, "es") || Number(!!a.is_technical) - Number(!!b.is_technical))
    .map((s) => ({ value: s.id, label: `Sección ${sectionDisplayName(s)}` }));
}

/** Picking another grade clears the section, which belongs to the previous one. */
export function changeGrade(value: GradeSectionFilterValue, gradeLevel: string): GradeSectionFilterValue {
  return gradeLevel === value.gradeLevel ? value : { gradeLevel, sectionId: ALL_FILTER };
}

/** The filter as the page functions take it: NULL means "all". */
export function toGradeSectionArgs(value: GradeSectionFilterValue): {
  gradeLevel: string | null;
  sectionId: string | null;
} {
  const gradeLevel = value.gradeLevel === ALL_FILTER ? null : value.gradeLevel;
  return {
    gradeLevel,
    sectionId: gradeLevel === null || value.sectionId === ALL_FILTER ? null : value.sectionId,
  };
}

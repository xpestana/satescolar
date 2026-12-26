import { useMemo } from "react";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ALL_FILTER,
  buildGradeOptionGroups,
  buildSectionOptions,
  changeGrade,
  type FilterSection,
  type GradeSectionFilterValue,
} from "@/lib/gradeSectionFilter";

interface Props {
  sections: readonly FilterSection[];
  value: GradeSectionFilterValue;
  onChange: (value: GradeSectionFilterValue) => void;
  /** Text of the "all grades" option. */
  allGradesLabel?: string;
}

/**
 * Grade select and, once a grade is picked, the select of its sections next to it.
 * Shared by the Centro de Consultas and Inscripciones.
 */
export function GradeSectionFilter({ sections, value, onChange, allGradesLabel = "Todos los grados" }: Props) {
  const gradeGroups = useMemo(() => buildGradeOptionGroups(sections), [sections]);
  const sectionOptions = useMemo(() => buildSectionOptions(sections, value.gradeLevel), [sections, value.gradeLevel]);

  if (gradeGroups.length === 0) return null;

  return (
    <>
      <Select value={value.gradeLevel} onValueChange={(gradeLevel) => onChange(changeGrade(value, gradeLevel))}>
        <SelectTrigger className="h-9 w-[170px]" aria-label="Nivel / Grado / Año">
          <SelectValue placeholder="Nivel / Grado / Año" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_FILTER}>{allGradesLabel}</SelectItem>
          {gradeGroups.map((group) => (
            <SelectGroup key={group.label}>
              <SelectLabel>{group.label}</SelectLabel>
              {group.options.map((g) => (
                <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>

      {value.gradeLevel !== ALL_FILTER && (
        <Select value={value.sectionId} onValueChange={(sectionId) => onChange({ ...value, sectionId })}>
          <SelectTrigger className="h-9 w-[170px]" aria-label="Sección">
            <SelectValue placeholder="Sección" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_FILTER}>Todas las secciones</SelectItem>
            {sectionOptions.map((s) => (
              <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </>
  );
}

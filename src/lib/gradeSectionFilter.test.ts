import { describe, expect, it } from "vitest";
import {
  ALL_FILTER,
  buildGradeOptionGroups,
  buildSectionOptions,
  changeGrade,
  toGradeSectionArgs,
  type FilterSection,
} from "@/lib/gradeSectionFilter";

const sections: FilterSection[] = [
  { id: "s3", name: "B", grade_level: "1_grado" },
  { id: "s1", name: "A", grade_level: "i_nivel" },
  { id: "s5", name: "A", grade_level: "1_ano", is_technical: true },
  { id: "s4", name: "A", grade_level: "1_ano", is_technical: false },
  { id: "s2", name: "A", grade_level: "1_grado" },
];

describe("buildGradeOptionGroups", () => {
  it("lists only grades with sections, grouped and in school order", () => {
    expect(buildGradeOptionGroups(sections)).toEqual([
      { label: "Preescolar / Maternal", options: [{ value: "i_nivel", label: "I Nivel" }] },
      { label: "Primaria", options: [{ value: "1_grado", label: "1er Grado" }] },
      { label: "Bachillerato", options: [{ value: "1_ano", label: "1er Año" }] },
    ]);
  });

  it("is empty without sections", () => {
    expect(buildGradeOptionGroups([])).toEqual([]);
  });

  it("keeps an unknown grade under Otros", () => {
    expect(buildGradeOptionGroups([{ id: "x", name: "A", grade_level: "nuevo" }])).toEqual([
      { label: "Otros", options: [{ value: "nuevo", label: "nuevo" }] },
    ]);
  });
});

describe("buildSectionOptions", () => {
  it("returns the sections of the grade by letter", () => {
    expect(buildSectionOptions(sections, "1_grado")).toEqual([
      { value: "s2", label: "Sección A" },
      { value: "s3", label: "Sección B" },
    ]);
  });

  it("puts the técnica section after its regular twin", () => {
    expect(buildSectionOptions(sections, "1_ano").map((o) => o.label)).toEqual([
      "Sección A",
      "Sección A (Técnica)",
    ]);
  });

  it("is empty for all grades or a grade without sections", () => {
    expect(buildSectionOptions(sections, ALL_FILTER)).toEqual([]);
    expect(buildSectionOptions(sections, "6_ano")).toEqual([]);
  });

  it("does not reorder the input list", () => {
    const copy = [...sections];
    buildSectionOptions(sections, "1_grado");
    expect(sections).toEqual(copy);
  });
});

describe("changeGrade", () => {
  it("clears the section when the grade changes", () => {
    expect(changeGrade({ gradeLevel: "1_grado", sectionId: "s2" }, "i_nivel")).toEqual({
      gradeLevel: "i_nivel",
      sectionId: ALL_FILTER,
    });
  });

  it("keeps the section when the same grade is picked again", () => {
    const value = { gradeLevel: "1_grado", sectionId: "s2" };
    expect(changeGrade(value, "1_grado")).toBe(value);
  });
});

describe("toGradeSectionArgs", () => {
  it("maps all to null", () => {
    expect(toGradeSectionArgs({ gradeLevel: ALL_FILTER, sectionId: ALL_FILTER })).toEqual({
      gradeLevel: null,
      sectionId: null,
    });
  });

  it("passes grade and section", () => {
    expect(toGradeSectionArgs({ gradeLevel: "1_grado", sectionId: "s2" })).toEqual({
      gradeLevel: "1_grado",
      sectionId: "s2",
    });
  });

  it("ignores a section left over without a grade", () => {
    expect(toGradeSectionArgs({ gradeLevel: ALL_FILTER, sectionId: "s2" })).toEqual({
      gradeLevel: null,
      sectionId: null,
    });
  });
});

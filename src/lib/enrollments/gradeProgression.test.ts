import { describe, expect, it } from "vitest";
import { enrollmentSections } from "./gradeProgression";

const sections = ["6_grado", "1_ano", "1_ano", "2_ano", "6_ano"].map((grade_level, i) => ({ id: `s${i}`, name: "A", grade_level }));
const offered = (nivelGrado?: string) => {
  const { options, suggestedId } = enrollmentSections(sections, nivelGrado);
  return { ids: options.map((s) => s.id), suggestedId };
};

describe("enrollmentSections", () => {
  it("offers the current grade and the next, and suggests the first section of the next", () => {
    expect(offered("6to Grado")).toEqual({ ids: ["s0", "s1", "s2"], suggestedId: "s1" });
    expect(offered("1_ano")).toEqual({ ids: ["s1", "s2", "s3"], suggestedId: "s3" });
  });

  it("has no next grade after the last year", () => {
    expect(offered("6to Año")).toEqual({ ids: ["s4"], suggestedId: "" });
  });

  it("offers every section when the student has no grade, and none for an unknown one", () => {
    expect(offered(undefined).ids).toHaveLength(5);
    expect(offered("Kinder")).toEqual({ ids: [], suggestedId: "" });
  });
});

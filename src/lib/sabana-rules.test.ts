import { describe, it, expect } from "vitest";
import { countsInSabanaAverage, uniqueSubjectColumns } from "./sabana-rules";

describe("uniqueSubjectColumns", () => {
  it("keeps one column per área when several GCRP groups share it", () => {
    const columns = uniqueSubjectColumns([
      { id: "math", subject_id: "s-math" },
      { id: "gcrp-a", subject_id: "s-gcrp" },
      { id: "gcrp-b", subject_id: "s-gcrp" },
    ]);
    expect(columns.map((c) => c.id)).toEqual(["math", "gcrp-a"]);
  });

  it("keeps the order of the areas", () => {
    const columns = uniqueSubjectColumns([
      { id: "a", subject_id: "1" },
      { id: "b", subject_id: "2" },
    ]);
    expect(columns.map((c) => c.id)).toEqual(["a", "b"]);
  });
});

describe("countsInSabanaAverage", () => {
  it("leaves GCRP out of the average", () => {
    expect(countsInSabanaAverage({ subject_type: "gcrp" })).toBe(false);
  });

  it("counts every other area, including a missing type (regular by default)", () => {
    expect(countsInSabanaAverage({ subject_type: "regular" })).toBe(true);
    expect(countsInSabanaAverage({ subject_type: "orientacion" })).toBe(true);
    expect(countsInSabanaAverage({})).toBe(true);
    expect(countsInSabanaAverage(null)).toBe(true);
  });
});

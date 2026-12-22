import { describe, expect, it } from "vitest";
import { assignmentReportTitle, normalizeReportTitle } from "./assignmentReportTitle";

describe("assignmentReportTitle", () => {
  it("uses the assignment's own title", () => {
    expect(assignmentReportTitle("Educación Física", "1er Grado")).toBe("Educación Física");
  });

  it("falls back to the subject name when there is none or it is blank", () => {
    expect(assignmentReportTitle(null, "1er Grado")).toBe("1er Grado");
    expect(assignmentReportTitle(undefined, "1er Grado")).toBe("1er Grado");
    expect(assignmentReportTitle("   ", "1er Grado")).toBe("1er Grado");
  });
});

describe("normalizeReportTitle", () => {
  it("trims and collapses spaces", () => {
    expect(normalizeReportTitle("  Inglés   y Computación ", "1er Grado")).toBe("Inglés y Computación");
  });

  it("saves nothing for a blank title or the subject name itself", () => {
    expect(normalizeReportTitle("", "1er Grado")).toBeNull();
    expect(normalizeReportTitle("1ER GRADO", "1er Grado")).toBeNull();
  });

  it("keeps at most 80 characters", () => {
    expect(normalizeReportTitle("x".repeat(100), "1er Grado")).toHaveLength(80);
  });
});

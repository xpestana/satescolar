import { describe, expect, it } from "vitest";
import { parseStudentSearchPage, studentSearchArgs } from "@/lib/studentLists/studentSearchPage";
import { enrollmentListArgs, parseEnrollmentListPage } from "@/lib/studentLists/enrollmentListPage";

describe("studentSearchArgs", () => {
  it("sends null for empty filters and trims the search", () => {
    expect(
      studentSearchArgs("school", { schoolYearId: null, search: "  ", gradeLevel: null, sectionId: null }, 10, 0),
    ).toEqual({
      _school_id: "school",
      _school_year_id: null,
      _search: null,
      _grade_level: null,
      _section_id: null,
      _limit: 10,
      _offset: 0,
    });
  });

  it("passes year, grade, section and the page", () => {
    expect(
      studentSearchArgs("school", { schoolYearId: "y", search: " pérez ", gradeLevel: "1_grado", sectionId: "s" }, 10, 20),
    ).toMatchObject({ _school_year_id: "y", _search: "pérez", _grade_level: "1_grado", _section_id: "s", _offset: 20 });
  });

  it("drops a section without a grade, a negative offset, and allows an export without limit", () => {
    expect(
      studentSearchArgs("school", { schoolYearId: null, search: "", gradeLevel: null, sectionId: "s" }, null, -5),
    ).toMatchObject({ _section_id: null, _limit: null, _offset: 0 });
  });
});

describe("parseStudentSearchPage", () => {
  it("reads total and rows", () => {
    const row = { id: "1", document_id: "V-1", photo_url: null, form_data: {}, family_id: "f", families: null };
    expect(parseStudentSearchPage({ total: 3, rows: [row] })).toEqual({ total: 3, rows: [row] });
  });

  it("is empty for a null or malformed answer", () => {
    expect(parseStudentSearchPage(null)).toEqual({ total: 0, rows: [] });
    expect(parseStudentSearchPage({ total: "x", rows: "no" })).toEqual({ total: 0, rows: [] });
  });
});

describe("enrollmentListArgs", () => {
  it("maps the status and leaves all as null", () => {
    expect(
      enrollmentListArgs("school", "y", { search: "", status: "all", gradeLevel: null, sectionId: null }, 20, 0),
    ).toMatchObject({ _school_year_id: "y", _status: null, _grade_level: null, _section_id: null });
    expect(
      enrollmentListArgs("school", "y", { search: "", status: "pending", gradeLevel: null, sectionId: null }, 20, 0),
    ).toMatchObject({ _status: "pending" });
  });

  it("works without a school year", () => {
    expect(
      enrollmentListArgs("school", null, { search: "ana", status: "enrolled", gradeLevel: "i_nivel", sectionId: "s" }, 20, 40),
    ).toMatchObject({ _school_year_id: null, _search: "ana", _grade_level: "i_nivel", _section_id: "s", _offset: 40 });
  });
});

describe("parseEnrollmentListPage", () => {
  const enrolled = {
    id: "1", document_id: "V-1", photo_url: null, form_data: { primer_nombre: "Ana" }, family_id: "f1",
    family_name: "Pérez Gómez",
    enrollment: { id: "e1", enrollment_type: "Nuevo ingreso", section_id: "s1", section_name: "A", grade_level: "1_ano", is_technical: true },
  };
  const pending = {
    id: "2", document_id: null, photo_url: null, form_data: null, family_id: "f2", family_name: null, enrollment: null,
  };

  it("maps enrolled and pending rows", () => {
    const page = parseEnrollmentListPage({ total: 5, enrolled: 2, rows: [enrolled, pending] }, "2026 - 2027");
    expect(page.total).toBe(5);
    expect(page.enrolled).toBe(2);
    expect(page.pending).toBe(3);
    expect(page.rows[0]).toEqual({
      id: "1", document_id: "V-1", photo_url: null, form_data: { primer_nombre: "Ana" }, family_id: "f1",
      familyName: "Pérez Gómez", isEnrolled: true, enrollmentId: "e1", enrollmentSection: "A (Técnica)",
      enrollmentType: "Nuevo ingreso", enrollmentGradeLevel: "1_ano", enrollmentYear: "2026 - 2027",
    });
    expect(page.rows[1]).toMatchObject({ id: "2", familyName: "", isEnrolled: false, enrollmentId: undefined });
  });

  it("is empty for a null answer and never has negative pending", () => {
    expect(parseEnrollmentListPage(null, "")).toEqual({ total: 0, enrolled: 0, pending: 0, rows: [] });
    expect(parseEnrollmentListPage({ total: 1, enrolled: 3, rows: [] }, "").pending).toBe(0);
  });
});

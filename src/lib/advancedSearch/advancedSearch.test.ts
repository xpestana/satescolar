import { describe, expect, it, vi } from "vitest";
import { orderSearchColumns, searchCellText, searchColumns } from "./columns";
import { parseSearchPage, searchRequest, type AdvancedSearchFilters, type SearchPerson } from "./searchPage";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const filters: AdvancedSearchFilters = { search: "", schoolYearId: null, gradeLevel: null, sectionId: null, isPrimary: null };

describe("searchRequest", () => {
  it("students: year, grade and section; a section without a grade is dropped", () => {
    expect(searchRequest("student", "s", { ...filters, search: " pérez ", schoolYearId: "y", gradeLevel: "1_grado", sectionId: "x" }, 10, 20)).toEqual({
      fn: "get_student_search_page",
      args: { _school_id: "s", _search: "pérez", _school_year_id: "y", _grade_level: "1_grado", _section_id: "x", _limit: 10, _offset: 20 },
    });
    expect(searchRequest("student", "s", { ...filters, sectionId: "x" }, null, -5).args).toMatchObject({
      _search: null, _section_id: null, _limit: null, _offset: 0,
    });
  });

  it("representatives and teachers never receive the filters of students", () => {
    const all = { ...filters, schoolYearId: "y", gradeLevel: "1_grado", isPrimary: true };
    expect(searchRequest("representative", "s", all, 10)).toEqual({
      fn: "get_representative_search_page",
      args: { _school_id: "s", _search: null, _is_primary: true, _limit: 10, _offset: 0 },
    });
    expect(searchRequest("teacher", "s", all, 10)).toEqual({
      fn: "get_teacher_search_page",
      args: { _school_id: "s", _search: null, _limit: 10, _offset: 0 },
    });
  });
});

describe("parseSearchPage", () => {
  it("reads total and rows, and is empty for a malformed answer", () => {
    expect(parseSearchPage({ total: 3, rows: [{ id: "1" }] })).toEqual({ total: 3, rows: [{ id: "1" }] });
    expect(parseSearchPage(null)).toEqual({ total: 0, rows: [] });
    expect(parseSearchPage({ total: "x", rows: "no" })).toEqual({ total: 0, rows: [] });
  });
});

describe("columns", () => {
  const columns = searchColumns("representative", [{ field_name: "estado", field_label: "Estado" }]);
  const cell = (person: Partial<SearchPerson>, key: string) =>
    searchCellText(person as SearchPerson, columns.find((c) => c.key === key)!, { "0a1b2c3d-1111-2222": "Carabobo" });

  it("adds the form fields after the fixed ones", () => {
    expect(columns.map((c) => c.key)).toEqual([
      "photo_url", "document_id", "email", "phone", "family_name", "family_students", "family_students_count", "estado",
    ]);
  });

  it("orders the visible columns as dragged, new ones last", () => {
    const keys = (order: string[] | null) => orderSearchColumns(columns, ["document_id", "email", "estado"], order).map((c) => c.key);
    expect(keys(null)).toEqual(["document_id", "email", "estado"]);
    expect(keys(["estado", "phone", "document_id"])).toEqual(["estado", "document_id", "email"]);
    expect(keys(["borrada", "email"])).toEqual(["email", "document_id", "estado"]);
  });

  it("shows family, students and geographic names", () => {
    const person = {
      families: { father_last_name: "Pérez", mother_last_name: null },
      students: ["Ana Pérez", "Luis Pérez"],
      form_data: { estado: "0a1b2c3d-1111-2222" },
    };
    expect(cell(person, "family_name")).toBe("Pérez");
    expect(cell(person, "family_students")).toBe("Ana Pérez, Luis Pérez");
    expect(cell(person, "family_students_count")).toBe("2");
    expect(cell(person, "estado")).toBe("Carabobo");
    expect(cell({ form_data: { estado: "Zulia" } }, "estado")).toBe("Zulia");
    expect(cell({ form_data: null }, "estado")).toBe("");
  });
});

import { describe, expect, it } from "vitest";
import {
  familyListName,
  familySearchTotal,
  hasActiveFamilyFilters,
  toFamilyListRow,
  type FamilySearchRow,
} from "./familyListRows";

const row = (overrides: Partial<FamilySearchRow> = {}): FamilySearchRow => ({
  id: "f1",
  user_id: "u1",
  father_last_name: "Pérez",
  mother_last_name: "Gómez",
  contact_phone: null,
  address: null,
  is_suspended: false,
  created_at: "2026-01-01T00:00:00Z",
  email: "perez@correo.com",
  surname: "Pérez Gómez",
  representative_names: ["Ana Gómez"],
  students: [{ id: "s1", name: "Luis Pérez" }],
  total_count: 42,
  ...overrides,
});

describe("toFamilyListRow", () => {
  it("maps members and counts", () => {
    expect(toFamilyListRow(row())).toMatchObject({
      email: "perez@correo.com",
      representativeNames: ["Ana Gómez"],
      studentNames: ["Luis Pérez"],
      students: [{ id: "s1", name: "Luis Pérez" }],
      repsCount: 1,
      studentsCount: 1,
      hasMembers: true,
    });
  });

  it("handles a family without members or email", () => {
    expect(toFamilyListRow(row({ representative_names: [], students: [], email: null }))).toMatchObject({
      email: "Sin correo",
      repsCount: 0,
      studentsCount: 0,
      hasMembers: false,
    });
  });

  it("ignores malformed JSON from the database", () => {
    const mapped = toFamilyListRow(row({ representative_names: null, students: "x" }));
    expect(mapped.representativeNames).toEqual([]);
    expect(mapped.students).toEqual([]);
  });
});

describe("familySearchTotal", () => {
  it("reads the total from the first row", () => {
    expect(familySearchTotal([row(), row()])).toBe(42);
  });

  it("is 0 for an empty page", () => {
    expect(familySearchTotal([])).toBe(0);
  });
});

describe("helpers", () => {
  it("familyListName falls back to 'Sin datos'", () => {
    expect(familyListName({ father_last_name: null, mother_last_name: null })).toBe("Sin datos");
    expect(familyListName({ father_last_name: "A", mother_last_name: null })).toBe("A");
  });

  it("hasActiveFamilyFilters ignores blank text", () => {
    expect(hasActiveFamilyFilters({ name: "  ", email: "", status: "all" })).toBe(false);
    expect(hasActiveFamilyFilters({ name: "", email: "", status: "active" })).toBe(true);
  });
});

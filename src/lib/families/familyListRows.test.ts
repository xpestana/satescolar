import { describe, expect, it } from "vitest";
import {
  buildFamilyListRows,
  familyListName,
  filterFamilyRows,
  hasActiveFamilyFilters,
  normalizeSearch,
  type FamilyListFamily,
} from "./familyListRows";

const family = (id: string, overrides: Partial<FamilyListFamily> = {}): FamilyListFamily => ({
  id,
  user_id: `u-${id}`,
  father_last_name: null,
  mother_last_name: null,
  contact_phone: null,
  address: null,
  is_suspended: false,
  created_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

const rows = buildFamilyListRows(
  [
    family("f1", { father_last_name: "Pérez", mother_last_name: "Gómez", created_at: "2026-01-01T00:00:00Z" }),
    family("f2", { is_suspended: true, created_at: "2026-03-01T00:00:00Z" }),
    family("f3", { created_at: "2026-02-01T00:00:00Z" }),
  ],
  [{ family_id: "f2", primer_nombre: "Ana", primer_apellido: "Rojas" }],
  [
    { id: "s1", family_id: "f1", primer_nombre: "Luis", primer_apellido: "Pérez" },
    { id: "s2", family_id: "f3", primer_nombre: null, primer_apellido: null },
  ],
);
const emails = { "u-f1": "perez@correo.com", "u-f2": "rojas@correo.com", "u-f3": "mora@correo.com" };
const ids = (list: { id: string }[]) => list.map((r) => r.id);

describe("buildFamilyListRows", () => {
  it("joins members and sorts newest first", () => {
    expect(ids(rows)).toEqual(["f2", "f3", "f1"]);
    const f1 = rows.find((r) => r.id === "f1")!;
    expect(f1).toMatchObject({ studentNames: ["Luis Pérez"], repsCount: 0, studentsCount: 1, hasMembers: true });
    expect(f1.students).toEqual([{ id: "s1", name: "Luis Pérez" }]);
  });

  it("uses 'Sin nombre' for people without names and marks empty families", () => {
    expect(rows.find((r) => r.id === "f3")!.studentNames).toEqual(["Sin nombre"]);
    const empty = buildFamilyListRows([family("x")], [], []);
    expect(empty[0]).toMatchObject({ hasMembers: false, repsCount: 0, studentsCount: 0 });
  });
});

describe("filterFamilyRows", () => {
  const all = { name: "", email: "", status: "all" as const };

  it("returns every row without filters, across what used to be pages", () => {
    expect(filterFamilyRows(rows, all, emails)).toHaveLength(3);
  });

  it("finds by family surname ignoring accents and case", () => {
    expect(ids(filterFamilyRows(rows, { ...all, name: "perez gomez" }, emails))).toEqual(["f1"]);
  });

  it("finds a family without surnames by its representative's name", () => {
    expect(ids(filterFamilyRows(rows, { ...all, name: "rojas" }, emails))).toEqual(["f2"]);
  });

  it("filters by email", () => {
    expect(ids(filterFamilyRows(rows, { ...all, email: "MORA@" }, emails))).toEqual(["f3"]);
  });

  it("filters by status", () => {
    expect(ids(filterFamilyRows(rows, { ...all, status: "suspended" }, emails))).toEqual(["f2"]);
    expect(ids(filterFamilyRows(rows, { ...all, status: "active" }, emails))).toEqual(["f3", "f1"]);
  });

  it("finds nothing by email while emails are not loaded", () => {
    expect(filterFamilyRows(rows, { ...all, email: "perez" }, {})).toEqual([]);
  });
});

describe("helpers", () => {
  it("familyListName falls back to 'Sin datos'", () => {
    expect(familyListName({ father_last_name: null, mother_last_name: null })).toBe("Sin datos");
    expect(familyListName({ father_last_name: "A", mother_last_name: null })).toBe("A");
  });

  it("normalizeSearch strips accents and spaces", () => {
    expect(normalizeSearch("  NÚÑEZ ")).toBe("nunez");
  });

  it("hasActiveFamilyFilters ignores blank text", () => {
    expect(hasActiveFamilyFilters({ name: "  ", email: "", status: "all" })).toBe(false);
    expect(hasActiveFamilyFilters({ name: "", email: "", status: "active" })).toBe(true);
  });
});

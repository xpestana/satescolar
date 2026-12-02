/**
 * Rows of the Familias list (`/registros/familias`) and of the family picker.
 *
 * The database filters, sorts and paginates (`search_school_families`, migration
 * 20261202140000_search_school_families); this module only turns its rows into what the UI uses.
 */

/** One row of `search_school_families`. */
export interface FamilySearchRow {
  id: string;
  user_id: string;
  father_last_name: string | null;
  mother_last_name: string | null;
  contact_phone: string | null;
  address: string | null;
  is_suspended: boolean;
  created_at: string;
  email: string | null;
  surname: string | null;
  representative_names: unknown;
  students: unknown;
  total_count: number;
}

export interface FamilyListRow {
  id: string;
  user_id: string;
  father_last_name: string | null;
  mother_last_name: string | null;
  contact_phone: string | null;
  address: string | null;
  is_suspended: boolean;
  email: string;
  representativeNames: string[];
  studentNames: string[];
  students: { id: string; name: string }[];
  repsCount: number;
  studentsCount: number;
  hasMembers: boolean;
}

export type FamilyStatusFilter = "all" | "active" | "suspended";

export interface FamilyListFilters {
  name: string;
  email: string;
  status: FamilyStatusFilter;
}

export const NO_EMAIL = "Sin correo";

/** `[father_last_name] [mother_last_name]`, or "Sin datos" when both are empty. */
export function familyListName(family: Pick<FamilyListRow, "father_last_name" | "mother_last_name">): string {
  const name = [family.father_last_name, family.mother_last_name].filter(Boolean).join(" ").trim();
  return name || "Sin datos";
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function asStudents(value: unknown): { id: string; name: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is { id: unknown; name: unknown } => !!v && typeof v === "object")
    .map((v) => ({ id: String(v.id ?? ""), name: String(v.name ?? "Sin nombre") }));
}

export function toFamilyListRow(row: FamilySearchRow): FamilyListRow {
  const representativeNames = asStringArray(row.representative_names);
  const students = asStudents(row.students);
  return {
    id: row.id,
    user_id: row.user_id,
    father_last_name: row.father_last_name,
    mother_last_name: row.mother_last_name,
    contact_phone: row.contact_phone,
    address: row.address,
    is_suspended: row.is_suspended,
    email: row.email?.trim() || NO_EMAIL,
    representativeNames,
    studentNames: students.map((s) => s.name),
    students,
    repsCount: representativeNames.length,
    studentsCount: students.length,
    hasMembers: representativeNames.length > 0 || students.length > 0,
  };
}

/** Total rows matching the filters (every row of a page carries it; an empty page means 0). */
export function familySearchTotal(rows: Pick<FamilySearchRow, "total_count">[]): number {
  return rows.length > 0 ? Number(rows[0].total_count) || 0 : 0;
}

export function hasActiveFamilyFilters(filters: FamilyListFilters): boolean {
  return !!filters.name.trim() || !!filters.email.trim() || filters.status !== "all";
}

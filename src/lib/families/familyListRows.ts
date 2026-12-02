/**
 * Rows of the Familias list (`/registros/familias`) and its "Búsqueda Avanzada".
 *
 * The list loads every family of the school once and filters and paginates in the browser.
 * Before, it loaded one page of 10 and filtered only that page, so searching a family on
 * another page found nothing.
 */

export interface FamilyListFamily {
  id: string;
  user_id: string;
  father_last_name: string | null;
  mother_last_name: string | null;
  contact_phone: string | null;
  address: string | null;
  is_suspended: boolean;
  created_at: string;
}

export interface FamilyListPerson {
  id?: string;
  family_id: string;
  primer_nombre: string | null;
  primer_apellido: string | null;
}

export interface FamilyListRow extends FamilyListFamily {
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

const NO_NAME = "Sin nombre";

export function personDisplayName(person: Pick<FamilyListPerson, "primer_nombre" | "primer_apellido">): string {
  return [person.primer_nombre, person.primer_apellido].filter(Boolean).join(" ") || NO_NAME;
}

/** `[father_last_name] [mother_last_name]`, or "Sin datos" when both are empty. */
export function familyListName(family: Pick<FamilyListFamily, "father_last_name" | "mother_last_name">): string {
  const name = [family.father_last_name, family.mother_last_name].filter(Boolean).join(" ").trim();
  return name || "Sin datos";
}

function groupByFamily(people: FamilyListPerson[]): Map<string, FamilyListPerson[]> {
  const map = new Map<string, FamilyListPerson[]>();
  for (const person of people) {
    const list = map.get(person.family_id) ?? [];
    list.push(person);
    map.set(person.family_id, list);
  }
  return map;
}

/** Joins families with their representatives and students, newest family first. */
export function buildFamilyListRows(
  families: FamilyListFamily[],
  representatives: FamilyListPerson[],
  students: FamilyListPerson[],
): FamilyListRow[] {
  const repsByFamily = groupByFamily(representatives);
  const studentsByFamily = groupByFamily(students);

  return families
    .map((family) => {
      const reps = repsByFamily.get(family.id) ?? [];
      const kids = studentsByFamily.get(family.id) ?? [];
      return {
        ...family,
        representativeNames: reps.map(personDisplayName),
        studentNames: kids.map(personDisplayName),
        students: kids.map((s) => ({ id: s.id ?? "", name: personDisplayName(s) })),
        repsCount: reps.length,
        studentsCount: kids.length,
        hasMembers: reps.length > 0 || kids.length > 0,
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Lowercase without accents, so "perez" finds "Pérez". */
export function normalizeSearch(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/**
 * Applies the advanced search. "Nombre de familia" matches the family surnames and also the
 * names of its representatives and students (many families have no surnames of their own).
 */
export function filterFamilyRows(
  rows: FamilyListRow[],
  filters: FamilyListFilters,
  emails: Record<string, string>,
): FamilyListRow[] {
  const name = normalizeSearch(filters.name);
  const email = normalizeSearch(filters.email);

  return rows.filter((row) => {
    if (filters.status === "active" && row.is_suspended) return false;
    if (filters.status === "suspended" && !row.is_suspended) return false;
    if (email && !normalizeSearch(emails[row.user_id] ?? "").includes(email)) return false;
    if (name) {
      const haystack = normalizeSearch(
        [familyListName(row), ...row.representativeNames, ...row.studentNames].join(" "),
      );
      if (!haystack.includes(name)) return false;
    }
    return true;
  });
}

export function hasActiveFamilyFilters(filters: FamilyListFilters): boolean {
  return !!filters.name.trim() || !!filters.email.trim() || filters.status !== "all";
}

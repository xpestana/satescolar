import type { SearchPerson } from "@/lib/advancedSearch/searchPage";
import { GEO_UUID_PATTERN } from "@/lib/geo-resolve";

/** Centro de Consultas › Búsqueda avanzada: the columns of each tab and the text of each cell. */

export type SearchFormType = "student" | "representative" | "teacher";

export interface SearchColumn {
  key: string;
  label: string;
  /** The value lives in `form_data` (a field of the school's form). */
  isFormData: boolean;
}

export const PHOTO_COLUMN = "photo_url";

export const SEARCH_TYPE_LABELS: Record<SearchFormType, string> = {
  student: "Estudiantes",
  representative: "Representantes",
  teacher: "Docentes",
};

const fixed = (key: string, label: string): SearchColumn => ({ key, label, isFormData: false });

const FIXED_COLUMNS: Record<SearchFormType, SearchColumn[]> = {
  student: [fixed(PHOTO_COLUMN, "Foto"), fixed("document_id", "Cédula"), fixed("family_name", "Familia")],
  representative: [
    fixed(PHOTO_COLUMN, "Foto"),
    fixed("document_id", "Cédula"),
    fixed("email", "Email"),
    fixed("phone", "Teléfono"),
    fixed("family_name", "Familia"),
    fixed("family_students", "Estudiantes"),
    fixed("family_students_count", "Nº Estudiantes"),
  ],
  teacher: [
    fixed(PHOTO_COLUMN, "Foto"),
    fixed("document_id", "Cédula"),
    fixed("email", "Email"),
    fixed("phone", "Teléfono"),
  ],
};

/** Fixed columns of the tab, then the visible fields of the school's form. */
export function searchColumns(
  formType: SearchFormType,
  formFields: readonly { field_name: string; field_label: string }[],
): SearchColumn[] {
  return [
    ...FIXED_COLUMNS[formType],
    ...formFields.map((f) => ({ key: f.field_name, label: f.field_label, isFormData: true })),
  ];
}

/** The visible columns in the order the user dragged them; the ones never dragged go last. */
export function orderSearchColumns(
  columns: readonly SearchColumn[],
  visibleKeys: readonly string[],
  order: readonly string[] | null,
): SearchColumn[] {
  const visible = new Set(visibleKeys);
  if (!order) return columns.filter((c) => visible.has(c.key));
  const byKey = new Map(columns.map((c) => [c.key, c]));
  const keys = [...order.filter((k) => visible.has(k)), ...visibleKeys.filter((k) => !order.includes(k))];
  return keys.map((k) => byKey.get(k)).filter((c): c is SearchColumn => !!c);
}

/** Text of a cell, empty when there is no value. Geographic fields keep an id: its name is shown. */
export function searchCellText(person: SearchPerson, column: SearchColumn, geoNames: Record<string, string>): string {
  if (column.isFormData) {
    const value = person.form_data?.[column.key];
    if (value === null || value === undefined) return "";
    const text = String(value);
    return (GEO_UUID_PATTERN.test(text) && geoNames[text]) || text;
  }
  switch (column.key) {
    case "document_id":
      return person.document_id ?? "";
    case "email":
      return person.email ?? "";
    case "phone":
      return person.phone ?? "";
    case "family_name":
      return [person.families?.father_last_name, person.families?.mother_last_name].filter(Boolean).join(" ");
    case "family_students":
      return (person.students ?? []).join(", ");
    case "family_students_count":
      return String((person.students ?? []).length);
    default:
      return "";
  }
}

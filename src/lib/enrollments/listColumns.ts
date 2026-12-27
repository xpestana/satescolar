import { ENROLLMENT_CUSTOM_FIELDS } from "@/lib/enrollment-completeness";
import { resolveGeoDisplayValue } from "@/lib/geo-resolve";
import { gradeLabel } from "@/lib/gradeLevels";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

/** Inscripciones list: its columns (fixed ones plus the fields of the planilla) and their text. */

export interface ListColumn {
  key: string;
  label: string;
}

/** Fixed columns that can be hidden. Acciones and Foto always show. */
export const FIXED_LIST_COLUMNS: ListColumn[] = [
  { key: "_estado", label: "Estado inscripción" },
  { key: "_nombre", label: "Nombre" },
  { key: "_cedula", label: "Cédula" },
  { key: "_familia", label: "Familia" },
  { key: "_grado", label: "Grado" },
];

/** Data of each family on the list, by family id. */
export interface FamilyLookup {
  representatives: Map<string, { form_data: Record<string, unknown> | null }>;
  families: Map<string, Record<string, unknown>>;
}

interface PlanillaSection {
  section_type: string;
  field_names: unknown;
}

interface FormFieldLabel {
  form_type: string;
  field_name: string;
  field_label: string;
}

/** `student:primer_nombre` → its owner and its field. */
function splitFieldKey(fieldKey: string): { type: string; name: string } {
  const [type, ...rest] = fieldKey.split(":");
  return { type, name: rest.join(":") };
}

function columnLabel(fieldKey: string, formFields: readonly FormFieldLabel[]): string {
  const { type, name } = splitFieldKey(fieldKey);
  if (type === "student" || type === "representative") {
    return formFields.find((f) => f.form_type === type && f.field_name === name)?.field_label || name;
  }
  if (type === "family" || type === "custom") {
    return name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return name;
}

/** One column per field of the planilla, without repeats, ages or the enrollment's own fields. */
export function planillaColumns(
  sections: readonly PlanillaSection[],
  formFields: readonly FormFieldLabel[],
): ListColumn[] {
  const keys = sections
    .filter((s) => s.section_type === "fields" && Array.isArray(s.field_names))
    .flatMap((s) => s.field_names as string[])
    .filter((key) => !ENROLLMENT_CUSTOM_FIELDS.includes(key) && !key.endsWith(":_edad"));
  return [...new Set(keys)].map((key) => ({ key, label: columnLabel(key, formFields) }));
}

/** The columns in the order the user dragged them; the ones not in that order go last. */
export function orderListColumns(columns: readonly ListColumn[], order: readonly string[] | null): ListColumn[] {
  if (!order) return [...columns];
  const position = (key: string) => {
    const index = order.indexOf(key);
    return index === -1 ? order.length : index;
  };
  return [...columns].sort((a, b) => position(a.key) - position(b.key));
}

/** Text of a planilla column for a student. */
export function planillaCellText(
  student: StudentWithEnrollment,
  fieldKey: string,
  lookup: FamilyLookup,
  geoNames: Record<string, string>,
): string {
  const { type, name } = splitFieldKey(fieldKey);
  switch (type) {
    case "student":
    case "custom":
      return resolveGeoDisplayValue(student.form_data?.[name], geoNames);
    case "representative":
      return resolveGeoDisplayValue(lookup.representatives.get(student.family_id)?.form_data?.[name], geoNames);
    case "family":
      return resolveGeoDisplayValue(lookup.families.get(student.family_id)?.[name], geoNames);
    default:
      return "—";
  }
}

/** Name as the list shows it: "Nombres Apellidos". */
export function enrollmentStudentName(formData: Record<string, string> | null | undefined): string {
  const parts = [
    formData?.primer_nombre, formData?.segundo_nombre, formData?.primer_apellido, formData?.segundo_apellido,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : "Sin nombre";
}

/** "1er Grado / A" of an enrolled student. */
export function enrollmentPlace(student: StudentWithEnrollment): string {
  return `${gradeLabel(student.enrollmentGradeLevel)} / ${student.enrollmentSection}`;
}

/** Columns and rows of the PDF and Excel exports: the visible columns, in the order on screen. */
export function enrollmentExportTable(
  students: readonly StudentWithEnrollment[],
  isVisible: (key: string) => boolean,
  dynamicColumns: readonly ListColumn[],
  lookup: FamilyLookup,
  geoNames: Record<string, string>,
): { columns: ListColumn[]; rows: Record<string, string>[] } {
  const grade = FIXED_LIST_COLUMNS.filter((c) => c.key === "_grado");
  const others = FIXED_LIST_COLUMNS.filter((c) => c.key !== "_grado");
  const columns = [...others.filter((c) => isVisible(c.key)), ...dynamicColumns, ...grade.filter((c) => isVisible(c.key))];
  const rows = students.map((s) => ({
    _estado: s.isEnrolled ? `Inscrito - ${enrollmentPlace(s)}` : "Pendiente",
    _nombre: enrollmentStudentName(s.form_data),
    _cedula: s.document_id || "—",
    _familia: s.familyName,
    _grado: s.form_data?.grado || "—",
    ...Object.fromEntries(dynamicColumns.map((c) => [c.key, planillaCellText(s, c.key, lookup, geoNames)])),
  }));
  return { columns, rows };
}

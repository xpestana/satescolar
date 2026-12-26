// Completeness of a student's data for enrollment, by the required fields of the school's forms.

import { isEffectivelyRequired } from "@/lib/protected-fields";

// Custom planilla fields filled by the enrollment itself; they are not shown as list columns.
export const ENROLLMENT_CUSTOM_FIELDS = [
  "custom:tipo_de_estudiante",
  "custom:grupo_asignado",
  "custom:fecha_de_inscripcion",
];

/** System field for the profile photo. Its value lives in the person's `photo_url`, not in `form_data`. */
export const PROFILE_PHOTO_FIELD = "foto_perfil";

const isBlank = (value: unknown) =>
  value === null || value === undefined || (typeof value === "string" && !value.trim());

/**
 * Returns the required field names a person (student or representative) still has empty.
 * The profile photo counts as filled when the person has a `photo_url`.
 */
export function findMissingRequiredFields(
  requiredFieldNames: string[],
  formData: Record<string, unknown> | null,
  photoUrl: string | null,
): string[] {
  return requiredFieldNames.filter((name) =>
    name === PROFILE_PHOTO_FIELD ? isBlank(photoUrl) : isBlank(formData?.[name]),
  );
}

/** A form field as stored in `form_fields`, with what the required-field rule needs. */
export interface RequirableFormField {
  field_name: string;
  form_type: string;
  is_required: boolean;
  is_visible: boolean;
}

/**
 * Names of the fields a school's form requires: visible and marked required, plus the protected
 * system fields, which always count as required (see `protected-fields.ts`).
 */
export function requiredFieldNames(
  fields: readonly RequirableFormField[],
  formType: "student" | "representative",
): string[] {
  return fields
    .filter((f) => f.form_type === formType && f.is_visible && isEffectivelyRequired(formType, f.field_name, f.is_required))
    .map((f) => f.field_name);
}

/** The data of a person that completeness looks at. */
export interface PersonFormData {
  form_data: Record<string, unknown> | null;
  photo_url: string | null;
}

export interface CompletenessResult {
  isComplete: boolean;
  /** Missing fields as `student:<field_name>`. */
  missingStudentFields: string[];
  /** Missing fields as `representative:<field_name>`. */
  missingRepresentativeFields: string[];
}

/**
 * "Datos completos" of a student for enrollment: every required field of the school's student form,
 * and of its representative form for the primary representative. It is the same rule that decides
 * whether the enroll modal lets the school enroll, so the list colors and the modal always agree.
 * With no primary representative only the student form is checked, as in the modal.
 */
export function checkStudentCompleteness(
  formFields: readonly RequirableFormField[],
  student: PersonFormData,
  primaryRepresentative: PersonFormData | null,
): CompletenessResult {
  const missingStudentFields = findMissingRequiredFields(
    requiredFieldNames(formFields, "student"),
    student.form_data,
    student.photo_url,
  ).map((name) => `student:${name}`);
  const missingRepresentativeFields = primaryRepresentative
    ? findMissingRequiredFields(
        requiredFieldNames(formFields, "representative"),
        primaryRepresentative.form_data,
        primaryRepresentative.photo_url,
      ).map((name) => `representative:${name}`)
    : [];
  return {
    isComplete: missingStudentFields.length === 0 && missingRepresentativeFields.length === 0,
    missingStudentFields,
    missingRepresentativeFields,
  };
}

/** The three states of the Inscripciones legend. */
export type EnrollmentRowStatus = "complete" | "action" | "pending";

/**
 * Legend of the Inscripciones list: enrolled with complete data, one action left (enroll, or
 * complete the data), or pending with incomplete data.
 */
export function enrollmentRowStatus(isEnrolled: boolean, isComplete: boolean): EnrollmentRowStatus {
  if (isEnrolled && isComplete) return "complete";
  if (!isEnrolled && !isComplete) return "pending";
  return "action";
}

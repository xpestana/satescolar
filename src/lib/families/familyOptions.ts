import { buildPrimaryRepMap, resolveFamilySurname } from "@/lib/familyDisplayName";

/**
 * Options for the "Familia" picker of Editar Estudiante / Editar Representante.
 *
 * Each option shows the family's ACCOUNT email (its login, the one listed in "Familias") and the
 * family surname, resolved with the same fallbacks as the rest of the app (own surnames →
 * primary representative → student). See docs/desc/03-familias-y-representantes.md.
 */

export interface FamilyOptionFamily {
  id: string;
  user_id: string | null;
  father_last_name?: string | null;
  mother_last_name?: string | null;
}

export interface FamilyOptionRepresentative {
  family_id: string;
  is_primary: boolean | null;
  form_data: unknown;
}

export interface FamilyOptionStudent {
  family_id: string;
  form_data: unknown;
}

export interface FamilyOption {
  familyId: string;
  email: string;
  surname: string;
  /** `email — Apellidos`; also the text the picker searches. */
  label: string;
}

const NO_EMAIL = "Sin correo";
const NO_SURNAME = "Sin apellidos";

export function familyOptionLabel(email: string, surname: string): string {
  return `${email} — ${surname}`;
}

export function buildFamilyOptions(
  families: FamilyOptionFamily[],
  representatives: FamilyOptionRepresentative[],
  students: FamilyOptionStudent[],
  accountEmails: Record<string, string>,
): FamilyOption[] {
  const primaryRepFormData = buildPrimaryRepMap(representatives);
  const firstStudentFormData = new Map<string, unknown>();
  for (const student of students) {
    if (!firstStudentFormData.has(student.family_id)) {
      firstStudentFormData.set(student.family_id, student.form_data);
    }
  }

  return families
    .map((family) => {
      const email = (family.user_id && accountEmails[family.user_id]?.trim()) || NO_EMAIL;
      const surname =
        resolveFamilySurname(family, primaryRepFormData[family.id], firstStudentFormData.get(family.id)) ||
        NO_SURNAME;
      return { familyId: family.id, email, surname, label: familyOptionLabel(email, surname) };
    })
    .sort((a, b) => a.email.localeCompare(b.email, "es"));
}

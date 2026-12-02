import type { FamilySearchRow } from "@/lib/families/familyListRows";

/**
 * Options for the "Familia" picker of Editar Estudiante / Editar Representante.
 *
 * Each option shows the family's ACCOUNT email (its login, the one listed in "Familias") and the
 * family surname, resolved in the database with the same fallbacks as the rest of the app
 * (own surnames → primary representative → student). See docs/desc/03-familias-y-representantes.md.
 */

export interface FamilyOption {
  familyId: string;
  email: string;
  surname: string;
  /** `email — Apellidos`. */
  label: string;
}

const NO_EMAIL = "Sin correo";
const NO_SURNAME = "Sin apellidos";

export function familyOptionLabel(email: string, surname: string): string {
  return `${email} — ${surname}`;
}

export function toFamilyOption(row: Pick<FamilySearchRow, "id" | "email" | "surname">): FamilyOption {
  const email = row.email?.trim() || NO_EMAIL;
  const surname = row.surname?.trim() || NO_SURNAME;
  return { familyId: row.id, email, surname, label: familyOptionLabel(email, surname) };
}

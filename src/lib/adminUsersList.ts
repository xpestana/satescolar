/**
 * Admin › Usuarios: turns what `admin_users_list(role)` returns into the rows of the list.
 *
 * The database function only gathers raw data (supabase/migrations/20261215120000_admin_users_list.sql);
 * the display name is resolved here, in this order:
 *   1. `profiles.full_name` (staff accounts have it);
 *   2. teachers: the name in their teacher record;
 *   3. representatives: the family's primary representative, else "Familia <apellidos>";
 *   4. the name given when the account was created (auth user_metadata.full_name).
 * The school comes from the role row, else the teacher record, else the family's schools.
 */
import { studentFullName, type PersonFormData } from "@/lib/studentName";
import { resolveFamilySurname } from "@/lib/familyDisplayName";
import type { UserRoleKey } from "@/lib/userFilters";

const NO_NAME = "Sin nombre";

/** One element of `admin_users_list`. Empty fields are left out by the function. */
export interface AdminUserEntry {
  id: string;
  user_id: string;
  role: UserRoleKey;
  school_id?: string;
  school_name?: string;
  full_name?: string;
  login_count?: number;
  last_login_at?: string;
  email?: string;
  banned_until?: string;
  meta_full_name?: string;
  teachers?: { school_id?: string; school_name?: string; form_data?: PersonFormData }[];
  families?: {
    father_last_name?: string;
    mother_last_name?: string;
    primary_rep?: PersonFormData;
    schools?: { school_id?: string; name?: string }[];
  }[];
}

export interface AdminUserRow {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  school_id: string | null;
  school_name: string | null;
  /** Every institution of the account: its role, its teacher records and its families' schools. */
  school_ids: string[];
  role: UserRoleKey;
  is_suspended: boolean;
  login_count: number;
  last_login_at: string | null;
}

export function toAdminUserRow(entry: AdminUserEntry, now: number = Date.now()): AdminUserRow {
  let fullName = entry.full_name || NO_NAME;
  let schoolId = entry.school_id ?? null;
  let schoolName = entry.school_name || null;

  for (const t of entry.teachers ?? []) {
    if (!schoolName) {
      schoolId = t.school_id ?? null;
      schoolName = t.school_name || null;
    }
    if (fullName === NO_NAME) fullName = studentFullName(t.form_data);
  }

  for (const f of entry.families ?? []) {
    if (fullName === NO_NAME) {
      const rep = f.primary_rep;
      const repName = rep ? studentFullName(rep) : NO_NAME;
      const surname = resolveFamilySurname(f, rep);
      fullName = repName !== NO_NAME ? repName : surname ? `Familia ${surname}` : NO_NAME;
    }
  }
  for (const f of entry.families ?? []) {
    const links = f.schools ?? [];
    const names = links.map((s) => s.name).filter(Boolean);
    if (names.length > 0 && !schoolName) {
      schoolName = names.join(", ");
      schoolId = links[0]?.school_id ?? null;
    }
  }

  const schoolIds = [
    entry.school_id,
    ...(entry.teachers ?? []).map((t) => t.school_id),
    ...(entry.families ?? []).flatMap((f) => (f.schools ?? []).map((s) => s.school_id)),
  ].filter((id): id is string => !!id);

  const metaName = entry.meta_full_name?.trim();
  if (fullName === NO_NAME && metaName) fullName = metaName;

  return {
    id: entry.id,
    user_id: entry.user_id,
    full_name: fullName,
    email: entry.email ?? "",
    school_id: schoolId,
    school_name: schoolName,
    school_ids: [...new Set(schoolIds)],
    role: entry.role,
    is_suspended: entry.banned_until ? new Date(entry.banned_until).getTime() > now : false,
    login_count: entry.login_count ?? 0,
    last_login_at: entry.last_login_at ?? null,
  };
}

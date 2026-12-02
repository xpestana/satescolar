import { supabase } from "@/integrations/supabase/client";

export type FamilyMemberKind = "student" | "representative";

/**
 * Moves a student or a representative to another family of the same school.
 * The database checks that the caller is staff of the school and keeps one primary representative
 * per family (migration 20261202120000_move_family_members).
 */
export async function moveFamilyMember(
  kind: FamilyMemberKind,
  memberId: string,
  targetFamilyId: string,
): Promise<void> {
  const { error } =
    kind === "student"
      ? await supabase.rpc("move_student_to_family", { _student_id: memberId, _target_family_id: targetFamilyId })
      : await supabase.rpc("move_representative_to_family", {
          _representative_id: memberId,
          _target_family_id: targetFamilyId,
        });
  if (error) throw new Error(error.message || "No se pudo cambiar la familia");
}

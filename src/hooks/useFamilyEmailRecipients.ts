import { useQuery } from "@tanstack/react-query";
import { callRpc } from "@/lib/rpc";

export interface FamilyRecipient {
  familyId: string;
  email: string;
  name: string;
}

/**
 * Families of the school as bulk-email recipients, sorted by name: the family's ACCOUNT email (the
 * login shown in "Familias"), with the primary representative's as fallback. The rules and the
 * access check live in the database (`get_family_email_recipients`,
 * supabase/migrations/20261227120500_family_email_recipients.sql).
 */
export function useFamilyEmailRecipients(schoolId: string | null | undefined) {
  return useQuery({
    queryKey: ["email-families", schoolId],
    enabled: !!schoolId,
    queryFn: async (): Promise<FamilyRecipient[]> => {
      const { data, error } = await callRpc<FamilyRecipient[]>("get_family_email_recipients", { _school_id: schoolId });
      if (error) throw error;
      return data ?? [];
    },
  });
}

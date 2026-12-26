import { useQuery } from "@tanstack/react-query";
import { buildFamilyRecipients, type FamilyRecipient } from "@/lib/email/familyRecipients";
import { invokeEdgeFunction } from "@/lib/invokeEdgeFunction";
import { fetchSchoolFamilies, fetchSchoolRepresentatives } from "@/lib/schoolPeople";

/** Families of the school as bulk-email recipients (account email, with representative fallback). */
export function useFamilyEmailRecipients(schoolId: string | null | undefined) {
  return useQuery({
    queryKey: ["email-families", schoolId],
    enabled: !!schoolId,
    queryFn: async (): Promise<FamilyRecipient[]> => {
      const [families, representatives] = await Promise.all([
        fetchSchoolFamilies(schoolId as string),
        fetchSchoolRepresentatives(schoolId as string),
      ]);

      const userIds = [...new Set(families.map((f) => f.user_id).filter(Boolean))] as string[];
      const emails = userIds.length
        ? (
            await invokeEdgeFunction<{ emails?: Record<string, string> }>(
              "get-user-emails",
              { user_ids: userIds },
              "No se pudieron cargar los correos de las familias",
            )
          ).emails ?? {}
        : {};

      return buildFamilyRecipients(families, representatives, emails);
    },
  });
}

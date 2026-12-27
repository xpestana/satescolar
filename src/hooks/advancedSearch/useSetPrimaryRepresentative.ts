import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Makes a representative the primary one of the family; the others stop being it. */
export function useSetPrimaryRepresentative(schoolId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, familyId }: { id: string; familyId: string }) => {
      const { error: unsetError } = await supabase
        .from("representatives")
        .update({ is_primary: false })
        .eq("family_id", familyId);
      if (unsetError) throw unsetError;
      const { error } = await supabase.from("representatives").update({ is_primary: true }).eq("id", id);
      if (error) throw error;
    },
    // Also after a failure: the first of the two updates may have been saved
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["adv-search-records", schoolId, "representative"] }),
    onError: () => toast.error("No se pudo cambiar el representante principal. Intente nuevamente."),
  });
}

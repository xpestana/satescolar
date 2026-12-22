import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUserId as currentUserId } from "@/lib/currentUser";
import { toPayrollError } from "@/lib/payroll/withholdings/friendlyPayrollError";
import type { PayrollRounding } from "@/lib/payroll/types";

const KEY = "payroll-settings";

/** General payroll settings of a school. Without a row it rounds each line, as always. */
export function usePayrollSettings(schoolId: string | null | undefined) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: [KEY, schoolId],
    enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payroll_settings")
        .select("rounding_mode, updated_at")
        .eq("school_id", schoolId as string)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const setRounding = useMutation({
    mutationFn: async (rounding: PayrollRounding) => {
      const userId = await currentUserId();
      const { error } = await supabase
        .from("payroll_settings")
        .upsert(
          { school_id: schoolId as string, rounding_mode: rounding, updated_by: userId, updated_at: new Date().toISOString() },
          { onConflict: "school_id" }
        );
      if (error) throw toPayrollError(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY, schoolId] }),
  });

  const rounding: PayrollRounding = query.data?.rounding_mode === "net" ? "net" : "line";
  return { rounding, isLoading: query.isLoading, isFetched: query.isFetched, setRounding };
}

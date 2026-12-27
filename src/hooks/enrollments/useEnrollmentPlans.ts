import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolModules } from "@/hooks/useSchoolModules";

/**
 * Payment plans of the enrollment's school year (each year has its own) and the one the student has.
 * Assigning a plan belongs to the payments module (docs/desc/19-modulos.md): without it, nothing loads.
 */
export function useEnrollmentPlans(studentId: string, schoolId: string, schoolYearId: string) {
  const { isActive } = useSchoolModules();
  const hasPayments = isActive("payments");

  const { data: plans = [] } = useQuery({
    queryKey: ["available-plans", schoolId, schoolYearId, "names"],
    enabled: hasPayments,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payment_plans")
        .select("id, name")
        .eq("school_id", schoolId)
        .eq("school_year_id", schoolYearId)
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: currentPlan } = useQuery({
    queryKey: ["student-current-plan", studentId, schoolYearId, schoolId],
    enabled: hasPayments,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_payment_plans")
        .select("id, plan_id")
        .eq("student_id", studentId)
        .eq("school_year_id", schoolYearId)
        .eq("school_id", schoolId)
        .order("assigned_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  return { hasPayments, plans, currentPlan, isReady: !hasPayments || currentPlan !== undefined };
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { SectionOption } from "@/lib/enrollments/gradeProgression";
import { gradeLabel } from "@/lib/gradeLevels";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

export interface EnrollmentForm {
  section: SectionOption;
  enrollmentType: string;
  enrollmentDate: string;
  observations: string;
  /** Payment plan to assign; null leaves the one the student has. */
  planId: string | null;
}

interface CurrentPlan {
  id: string;
  plan_id: string;
}

/** Enrolls a student in a section, updates their grade and assigns the chosen payment plan. */
export function useSaveEnrollment(
  student: StudentWithEnrollment,
  schoolId: string,
  schoolYearId: string,
  currentPlan: CurrentPlan | null | undefined,
  onSaved: () => void,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (form: EnrollmentForm) => {
      const { error } = await supabase.from("enrollments").upsert(
        {
          student_id: student.id,
          section_id: form.section.id,
          school_year_id: schoolYearId,
          school_id: schoolId,
          enrollment_type: form.enrollmentType,
          enrollment_date: form.enrollmentDate || null,
          observations: form.observations.trim() || null,
        },
        { onConflict: "student_id,school_year_id,school_id" },
      );
      if (error) throw error;

      // The grade of the student's form follows the section
      const { error: studentError } = await supabase
        .from("students")
        .update({ form_data: { ...(student.form_data ?? {}), nivel_grado: gradeLabel(form.section.grade_level) } })
        .eq("id", student.id);
      if (studentError) throw studentError;

      if (!form.planId || form.planId === currentPlan?.plan_id) return;
      const { error: planError } = currentPlan
        ? await supabase
            .from("student_payment_plans")
            .update({ plan_id: form.planId, assigned_at: new Date().toISOString() })
            .eq("id", currentPlan.id)
        : await supabase.from("student_payment_plans").insert({
            student_id: student.id,
            plan_id: form.planId,
            school_id: schoolId,
            school_year_id: schoolYearId,
          });
      if (planError) throw planError;
    },
    onSuccess: () => {
      for (const key of ["all-student-plans", "all-student-balances", "student-current-plan", "enrollment-students"]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      toast.success("Estudiante inscrito", { description: "La inscripción se realizó correctamente." });
      onSaved();
    },
    onError: (error: Error) => {
      console.error("Error saving enrollment:", error);
      toast.error("No se pudo guardar la inscripción", { description: error.message });
    },
  });
}

import { useCallback, useMemo } from "react";
import type { EnrollmentFormField } from "@/hooks/useEnrollmentFormFields";
import { useEnrollmentFamilyContext } from "@/hooks/useEnrollmentListPage";
import { checkStudentCompleteness, enrollmentRowStatus, type EnrollmentRowStatus } from "@/lib/enrollment-completeness";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

/**
 * Families and primary representatives of the students on the page, and the row color they give:
 * the same "datos completos" rule as the enroll modal. `formFields` is undefined until loaded.
 */
export function useEnrollmentPageContext(
  students: readonly StudentWithEnrollment[],
  formFields: EnrollmentFormField[] | undefined,
) {
  const familyIds = useMemo(() => [...new Set(students.map((s) => s.family_id))], [students]);
  const { data: context, isPlaceholderData } = useEnrollmentFamilyContext(familyIds);

  const lookup = useMemo(
    () => ({
      representatives: new Map((context?.representatives ?? []).map((r) => [r.family_id, r])),
      families: new Map((context?.families ?? []).map((f) => [f.id as string, f])),
    }),
    [context],
  );

  const familiesReady = context !== undefined && !isPlaceholderData;
  /** null while loading: until then a representative would look absent. */
  const rowStatus = useCallback(
    (student: StudentWithEnrollment): EnrollmentRowStatus | null => {
      if (!formFields || (student.family_id && !familiesReady)) return null;
      const { isComplete } = checkStudentCompleteness(
        formFields, student, lookup.representatives.get(student.family_id) ?? null,
      );
      return enrollmentRowStatus(student.isEnrolled, isComplete);
    },
    [formFields, familiesReady, lookup],
  );

  return { lookup, rowStatus };
}

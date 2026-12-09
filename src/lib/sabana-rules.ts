/**
 * Sábana columns: one per área. Several GCRP groups of the same área (each one its own
 * assignment, with no section) share a single column; each student fills it with the grade of
 * the group they belong to.
 */
export function uniqueSubjectColumns<T extends { subject_id: string }>(assignments: T[]): T[] {
  const seen = new Set<string>();
  return assignments.filter((a) => {
    if (seen.has(a.subject_id)) return false;
    seen.add(a.subject_id);
    return true;
  });
}

/** GCRP is printed on the sábana but never counts toward a student's average nor the position. */
export function countsInSabanaAverage(subject: { subject_type?: string | null } | null | undefined): boolean {
  return subject?.subject_type !== "gcrp";
}

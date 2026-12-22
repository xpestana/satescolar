/**
 * The heading of an assignment's part of the primaria descriptive boleta: its own title when the
 * school set one (a specialist sharing the grade's subject, e.g. "Educación Física"), otherwise
 * the subject name.
 */
export function assignmentReportTitle(reportTitle: string | null | undefined, subjectName: string): string {
  const own = reportTitle?.trim();
  return own ? own : subjectName;
}

/** What to save from the title field: blank or the subject name itself means no title of its own. */
export function normalizeReportTitle(value: string, subjectName: string): string | null {
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.toLocaleLowerCase("es") === subjectName.trim().toLocaleLowerCase("es")) return null;
  return trimmed.slice(0, 80);
}

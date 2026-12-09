import { supabase } from "@/integrations/supabase/client";

/**
 * GCRP rows for the secondary report card (boleta de secundaria).
 *
 * A GCRP assignment has no section: its students come from several sections and are listed in
 * `gcrp_assignment_students`. The report card only loads the section's assignments, so the GCRP
 * row has to be added per student. Only the GCRP assignment marked as principal
 * (`is_main_report`) whose área has "Mostrar en Boletas" (`show_in_report_card`) is printed; a
 * student in several principal groups gets the first one by `display_order` and then by name.
 * GCRP never counts toward a student's average nor the section position.
 */

export type GcrpSubject = {
  name?: string;
  display_order?: number;
  evaluation_type?: string;
  subject_type?: string;
  show_in_report_card?: boolean | null;
};

export type GcrpAssignmentRow = {
  id: string;
  is_main_report?: boolean | null;
  subject?: GcrpSubject | null;
};

export type GcrpStudentLink = { student_id: string; assignment_id: string };

/** Report-card assignment for a GCRP row (`subject_type = "gcrp"`: out of averages and position). */
export type BoletaGcrpAssignment = {
  id: string;
  subject: { name: string; display_order?: number; evaluation_type?: string; subject_type: "gcrp" };
};

function compareGcrp(a: GcrpAssignmentRow, b: GcrpAssignmentRow): number {
  const byOrder = (a.subject?.display_order ?? 999) - (b.subject?.display_order ?? 999);
  if (byOrder !== 0) return byOrder;
  return (a.subject?.name ?? "").localeCompare(b.subject?.name ?? "");
}

/** Pure: for each student, the principal GCRP assignment that should appear on the boleta. */
export function pickMainGcrpByStudent(
  assignments: GcrpAssignmentRow[],
  links: GcrpStudentLink[],
): Map<string, BoletaGcrpAssignment> {
  const eligible = new Map(
    assignments
      .filter(
        (a) =>
          a.is_main_report &&
          a.subject?.subject_type === "gcrp" &&
          a.subject?.show_in_report_card !== false &&
          a.subject?.name,
      )
      .map((a) => [a.id, a]),
  );

  const candidatesByStudent = new Map<string, GcrpAssignmentRow[]>();
  for (const link of links) {
    const assignment = eligible.get(link.assignment_id);
    if (!assignment) continue;
    const list = candidatesByStudent.get(link.student_id) ?? [];
    if (!list.includes(assignment)) list.push(assignment);
    candidatesByStudent.set(link.student_id, list);
  }

  const result = new Map<string, BoletaGcrpAssignment>();
  for (const [studentId, candidates] of candidatesByStudent) {
    const [chosen] = [...candidates].sort(compareGcrp);
    result.set(studentId, {
      id: chosen.id,
      subject: {
        name: chosen.subject!.name!,
        display_order: chosen.subject?.display_order,
        evaluation_type: chosen.subject?.evaluation_type,
        subject_type: "gcrp",
      },
    });
  }
  return result;
}

/** Adds the student's GCRP row to the section's assignments, keeping the subject order. */
export function withGcrpAssignment<
  T extends { id: string; subject?: { display_order?: number } | null },
>(sectionAssignments: T[], gcrp: BoletaGcrpAssignment | undefined): (T | BoletaGcrpAssignment)[] {
  if (!gcrp) return sectionAssignments;
  return [...sectionAssignments, gcrp].sort(
    (a, b) => (a.subject?.display_order ?? 999) - (b.subject?.display_order ?? 999),
  );
}

/** Loads the principal GCRP assignment of each student for the school year. */
export async function loadMainGcrpByStudent(
  schoolId: string,
  yearId: string,
  studentIds: string[],
): Promise<Map<string, BoletaGcrpAssignment>> {
  if (studentIds.length === 0) return new Map();

  const { data: assignments } = await supabase
    .from("subject_teacher_assignments")
    .select("id, is_main_report, subject:subject_id(name, display_order, evaluation_type, subject_type, show_in_report_card)")
    .eq("school_id", schoolId)
    .eq("school_year_id", yearId)
    .is("section_id", null)
    .eq("is_main_report", true)
    .eq("is_suspended", false);

  const rows = (assignments ?? []) as GcrpAssignmentRow[];
  const gcrpIds = rows.filter((a) => a.subject?.subject_type === "gcrp").map((a) => a.id);
  if (gcrpIds.length === 0) return new Map();

  const { data: links } = await supabase
    .from("gcrp_assignment_students")
    .select("student_id, assignment_id")
    .in("assignment_id", gcrpIds)
    .in("student_id", studentIds);

  return pickMainGcrpByStudent(rows, (links ?? []) as GcrpStudentLink[]);
}

/** Loads `final_grades` of the students' GCRP rows for the given momentos. */
export async function loadGcrpGrades<Row>(
  schoolId: string,
  gcrpByStudent: Map<string, BoletaGcrpAssignment>,
  momentos: number[],
  columns: string,
): Promise<Row[]> {
  const assignmentIds = [...new Set([...gcrpByStudent.values()].map((a) => a.id))];
  const studentIds = [...gcrpByStudent.keys()];
  if (assignmentIds.length === 0) return [];

  const { data } = await supabase
    .from("final_grades")
    .select(columns)
    .eq("school_id", schoolId)
    .in("momento", momentos)
    .in("assignment_id", assignmentIds)
    .in("student_id", studentIds);

  // A student only gets the grade of their own principal group.
  return ((data ?? []) as unknown as (Row & { student_id: string; assignment_id: string })[]).filter(
    (g) => gcrpByStudent.get(g.student_id)?.id === g.assignment_id,
  );
}

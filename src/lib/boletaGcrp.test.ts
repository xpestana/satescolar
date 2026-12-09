import { describe, it, expect, vi, beforeEach } from "vitest";

type Row = Record<string, unknown>;
type Filter = { op: "eq" | "in" | "is"; column: string; value: unknown };

const tables: Record<string, Row[]> = {};

/** Minimal PostgREST stand-in: applies eq / in / is filters to in-memory rows. */
function queryBuilder(table: string) {
  const filters: Filter[] = [];
  const run = () =>
    (tables[table] ?? []).filter((row) =>
      filters.every((f) => {
        const v = row[f.column];
        if (f.op === "eq") return v === f.value;
        if (f.op === "is") return (v ?? null) === f.value;
        return (f.value as unknown[]).includes(v);
      }),
    );
  const builder = {
    select: () => builder,
    eq: (column: string, value: unknown) => (filters.push({ op: "eq", column, value }), builder),
    in: (column: string, value: unknown[]) => (filters.push({ op: "in", column, value }), builder),
    is: (column: string, value: unknown) => (filters.push({ op: "is", column, value }), builder),
    single: async () => ({ data: run()[0] ?? null }),
    maybeSingle: async () => ({ data: run()[0] ?? null }),
    then: (resolve: (r: { data: Row[] }) => unknown) => resolve({ data: run() }),
  };
  return builder;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => queryBuilder(table) },
}));

import { loadGcrpGrades, loadMainGcrpByStudent, pickMainGcrpByStudent, withGcrpAssignment } from "./boletaGcrp";
import { downloadAllBachilleratoBoletas, downloadBachilleratoBoleta } from "./bachilleratoBoleta";

const gcrpSubject = (name: string, display_order = 50) => ({
  name,
  display_order,
  evaluation_type: "literal",
  subject_type: "gcrp",
});

describe("pickMainGcrpByStudent", () => {
  it("keeps only the GCRP assignment marked as principal", () => {
    const result = pickMainGcrpByStudent(
      [
        { id: "main", is_main_report: true, subject: gcrpSubject("Teatro") },
        { id: "other", is_main_report: false, subject: gcrpSubject("Ajedrez") },
      ],
      [
        { student_id: "s1", assignment_id: "main" },
        { student_id: "s1", assignment_id: "other" },
        { student_id: "s2", assignment_id: "other" },
      ],
    );
    expect(result.get("s1")?.id).toBe("main");
    expect(result.has("s2")).toBe(false);
  });

  it("picks the first principal group by display order, then by name", () => {
    const result = pickMainGcrpByStudent(
      [
        { id: "late", is_main_report: true, subject: gcrpSubject("Banda", 60) },
        { id: "b", is_main_report: true, subject: gcrpSubject("Coral", 40) },
        { id: "a", is_main_report: true, subject: gcrpSubject("Ajedrez", 40) },
      ],
      [
        { student_id: "s1", assignment_id: "late" },
        { student_id: "s1", assignment_id: "b" },
        { student_id: "s1", assignment_id: "a" },
      ],
    );
    expect(result.get("s1")?.id).toBe("a");
  });

  it("ignores assignments that are not GCRP", () => {
    const result = pickMainGcrpByStudent(
      [{ id: "x", is_main_report: true, subject: { ...gcrpSubject("Castellano"), subject_type: "regular" } }],
      [{ student_id: "s1", assignment_id: "x" }],
    );
    expect(result.size).toBe(0);
  });

  it("marks the row as GCRP, so the boleta keeps it out of averages", () => {
    const result = pickMainGcrpByStudent(
      [{ id: "main", is_main_report: true, subject: gcrpSubject("Teatro") }],
      [{ student_id: "s1", assignment_id: "main" }],
    );
    expect(result.get("s1")).toMatchObject({ subject: { name: "Teatro", subject_type: "gcrp" } });
  });

  it("skips a GCRP área hidden with Mostrar en Boletas", () => {
    const result = pickMainGcrpByStudent(
      [{ id: "main", is_main_report: true, subject: { ...gcrpSubject("Teatro"), show_in_report_card: false } }],
      [{ student_id: "s1", assignment_id: "main" }],
    );
    expect(result.size).toBe(0);
  });
});

describe("withGcrpAssignment", () => {
  const section = [
    { id: "cast", subject: { name: "Castellano", display_order: 1 } },
    { id: "bio", subject: { name: "Biología", display_order: 90 } },
  ];

  it("inserts the GCRP row in subject order", () => {
    const gcrp = pickMainGcrpByStudent(
      [{ id: "g", is_main_report: true, subject: gcrpSubject("Teatro", 50) }],
      [{ student_id: "s1", assignment_id: "g" }],
    ).get("s1");
    expect(withGcrpAssignment(section, gcrp).map((a) => a.id)).toEqual(["cast", "g", "bio"]);
  });

  it("returns the section rows untouched when the student has no GCRP", () => {
    expect(withGcrpAssignment(section, undefined)).toBe(section);
  });
});

const SCHOOL = "school";
const YEAR = "year";
const SECTION = "sec";

function seedSchool() {
  for (const k of Object.keys(tables)) delete tables[k];
  tables.boleta_templates = [];
  tables.schools = [{ id: SCHOOL, name: "U.E. Prueba", logo_url: null }];
  tables.planilla_general_config = [];
  tables.subject_teacher_assignments = [
    {
      id: "math",
      school_id: SCHOOL,
      section_id: SECTION,
      school_year_id: YEAR,
      is_suspended: false,
      subject: { name: "MATEMATICA", display_order: 1, evaluation_type: "numeric" },
    },
    {
      id: "gcrp-main",
      school_id: SCHOOL,
      section_id: null,
      school_year_id: YEAR,
      is_suspended: false,
      is_main_report: true,
      subject: { name: "GRUPOS DE CREACION", display_order: 10, evaluation_type: "numeric", subject_type: "gcrp" },
    },
    {
      id: "gcrp-other",
      school_id: SCHOOL,
      section_id: null,
      school_year_id: YEAR,
      is_suspended: false,
      is_main_report: false,
      subject: { name: "OTRO GRUPO", display_order: 11, evaluation_type: "numeric", subject_type: "gcrp" },
    },
  ];
  tables.gcrp_assignment_students = [
    { student_id: "s1", assignment_id: "gcrp-main" },
    { student_id: "s1", assignment_id: "gcrp-other" },
    { student_id: "s2", assignment_id: "gcrp-main" },
  ];
  tables.final_grades = [
    { school_id: SCHOOL, student_id: "s1", assignment_id: "math", momento: 1, grade_value: "12", adjustment_points: 0 },
    { school_id: SCHOOL, student_id: "s2", assignment_id: "math", momento: 1, grade_value: "15", adjustment_points: 0 },
    { school_id: SCHOOL, student_id: "s1", assignment_id: "gcrp-main", momento: 1, grade_value: "20", adjustment_points: 0 },
    { school_id: SCHOOL, student_id: "s2", assignment_id: "gcrp-main", momento: 1, grade_value: "02", adjustment_points: 0 },
    { school_id: SCHOOL, student_id: "s1", assignment_id: "gcrp-other", momento: 1, grade_value: "19", adjustment_points: 0 },
  ];
}

describe("loading GCRP data", () => {
  beforeEach(seedSchool);

  it("loads each student's principal group and only its grades", async () => {
    const byStudent = await loadMainGcrpByStudent(SCHOOL, YEAR, ["s1", "s2", "s3"]);
    expect([...byStudent.entries()].map(([s, a]) => [s, a.id])).toEqual([
      ["s1", "gcrp-main"],
      ["s2", "gcrp-main"],
    ]);

    const grades = await loadGcrpGrades<{ student_id: string; grade_value: string }>(
      SCHOOL,
      byStudent,
      [1],
      "student_id, assignment_id, grade_value",
    );
    expect(grades.map((g) => [g.student_id, g.grade_value])).toEqual([
      ["s1", "20"],
      ["s2", "02"],
    ]);
  });
});

describe("downloadBachilleratoBoleta with GCRP", () => {
  beforeEach(seedSchool);

  const params = {
    schoolId: SCHOOL,
    studentId: "s1",
    studentName: "Alumno Uno",
    documentId: "V-1",
    sectionId: SECTION,
    sectionName: "U",
    gradeLabel: "1er Año",
    gradeKey: "1_ano",
    yearId: YEAR,
    yearRange: "2026 - 2027",
    momento: 1,
  };

  it("prints the principal GCRP row without counting it in the average or the position", async () => {
    const html = await downloadBachilleratoBoleta(params);
    expect(html).toContain("GRUPOS DE CREACION");
    expect(html).toContain("20");
    expect(html).not.toContain("OTRO GRUPO");
    // Average of section areas only (12), not (12 + 20) / 2 = 16.
    expect(html).toMatch(/Definitiva del Momento<\/div>\s*<div[^>]*>12<\/div>/);
    // s2 has 15 in Matemática and 02 in GCRP: s1 stays second, GCRP does not reorder the ranking.
    expect(html).toMatch(/Posición en la Sección<\/div>\s*<div[^>]*>2°<\/div>/);
  });

  it("keeps a GCRP área assigned to the section out of the average and the position", async () => {
    tables.subject_teacher_assignments.push({
      id: "gcrp-sec",
      school_id: SCHOOL,
      section_id: SECTION,
      school_year_id: YEAR,
      is_suspended: false,
      subject: { name: "GCRP DE SECCION", display_order: 5, evaluation_type: "numeric", subject_type: "gcrp" },
    });
    tables.final_grades.push(
      { school_id: SCHOOL, student_id: "s1", assignment_id: "gcrp-sec", momento: 1, grade_value: "20", adjustment_points: 0 },
      { school_id: SCHOOL, student_id: "s2", assignment_id: "gcrp-sec", momento: 1, grade_value: "01", adjustment_points: 0 },
    );
    const html = await downloadBachilleratoBoleta(params);
    expect(html).toContain("GCRP DE SECCION");
    // Counted, s1 would be (12 + 20) / 2 = 16 and first; GCRP stays out: 12 and second.
    expect(html).toMatch(/Definitiva del Momento<\/div>\s*<div[^>]*>12<\/div>/);
    expect(html).toMatch(/Posición en la Sección<\/div>\s*<div[^>]*>2°<\/div>/);
  });

  it("hides an área with Mostrar en Boletas off, from the table, the average and the position", async () => {
    tables.subject_teacher_assignments.push({
      id: "art",
      school_id: SCHOOL,
      section_id: SECTION,
      school_year_id: YEAR,
      is_suspended: false,
      subject: { name: "ARTE OCULTA", display_order: 2, evaluation_type: "numeric", show_in_report_card: false },
    });
    tables.final_grades.push(
      { school_id: SCHOOL, student_id: "s1", assignment_id: "art", momento: 1, grade_value: "20", adjustment_points: 0 },
      { school_id: SCHOOL, student_id: "s2", assignment_id: "art", momento: 1, grade_value: "01", adjustment_points: 0 },
    );
    const html = await downloadBachilleratoBoleta(params);
    expect(html).not.toContain("ARTE OCULTA");
    expect(html).toMatch(/Definitiva del Momento<\/div>\s*<div[^>]*>12<\/div>/);
    expect(html).toMatch(/Posición en la Sección<\/div>\s*<div[^>]*>2°<\/div>/);
  });

  it("keeps GCRP out of the position when the whole section is printed", async () => {
    tables.final_grades.push(
      { school_id: SCHOOL, student_id: "s1", assignment_id: "gcrp-sec", momento: 1, grade_value: "20", adjustment_points: 0 },
    );
    tables.subject_teacher_assignments.push({
      id: "gcrp-sec",
      school_id: SCHOOL,
      section_id: SECTION,
      school_year_id: YEAR,
      is_suspended: false,
      subject: { name: "GCRP DE SECCION", display_order: 5, evaluation_type: "numeric", subject_type: "gcrp" },
    });
    tables.final_grades.push(
      { school_id: SCHOOL, student_id: "s2", assignment_id: "gcrp-sec", momento: 1, grade_value: "01", adjustment_points: 0 },
    );
    const html = await downloadAllBachilleratoBoletas({
      schoolId: SCHOOL,
      sectionId: SECTION,
      sectionName: "U",
      gradeLabel: "1er Año",
      gradeKey: "1_ano",
      yearId: YEAR,
      yearRange: "2026 - 2027",
      momento: 1,
      students: [
        { studentId: "s1", studentName: "Alumno Uno", documentId: "V-1" },
        { studentId: "s2", studentName: "Alumno Dos", documentId: "V-2" },
      ],
    });
    const positions = [...html.matchAll(/Posición en la Sección<\/div>\s*<div[^>]*>(\d+)°<\/div>/g)].map((m) => m[1]);
    expect(positions).toEqual(["2", "1"]);
  });
});

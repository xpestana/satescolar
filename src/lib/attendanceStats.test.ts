import { describe, expect, it } from "vitest";
import { toAttendanceStats, type RawAttendanceStats } from "./attendanceStats";

const raw: RawAttendanceStats = {
  total: 10,
  present: 7,
  trend: [
    { date: "2026-12-01", present: 4, absent: 1 },
    { date: "2026-12-02", present: 3, absent: 2 },
  ],
  by_section: [
    { section_id: "s1", subject_id: null, present: 4, absent: 0, section_name: "A", grade_level: "1_ano", is_technical: false, subject_name: null, subject_abbreviation: null },
    { section_id: "s2", subject_id: "m1", present: 1, absent: 3, section_name: "B", grade_level: "4_ano", is_technical: true, subject_name: "Matemática", subject_abbreviation: "MAT" },
    { section_id: "s3", subject_id: null, present: 2, absent: 0, section_name: null, grade_level: null, is_technical: null, subject_name: null, subject_abbreviation: null },
  ],
  by_subject: [
    { subject_id: "m1", present: 1, absent: 3, subject_name: "Matemática", subject_abbreviation: null },
    { subject_id: "m2", present: 5, absent: 5, subject_name: "Inglés", subject_abbreviation: "ING" },
  ],
  top_absentees: [
    { student_id: "e1", absences: 3, total: 4, name: { primer_nombre: "Ana", primer_apellido: "Gil" } },
    { student_id: "e2", absences: 1, total: 4, name: {} },
    { student_id: "e3", absences: 1, total: 2, name: null },
  ],
};

describe("toAttendanceStats", () => {
  const stats = toAttendanceStats(raw);

  it("resumen con ausentes y porcentaje", () => {
    expect(stats.summary).toEqual({ totalRecords: 10, totalPresent: 7, totalAbsent: 3, attendanceRate: 70 });
    expect(toAttendanceStats({ ...raw, total: 0, present: 0 }).summary.attendanceRate).toBe(0);
  });

  it("tendencia por día en dd/MM", () => {
    expect(stats.trend).toEqual([
      { date: "01/12", present: 4, absent: 1 },
      { date: "02/12", present: 3, absent: 2 },
    ]);
  });

  it("por sección: etiqueta de grado y materia, de menor a mayor asistencia", () => {
    expect(stats.bySection.map((s) => [s.section, s.rate])).toEqual([
      ["MAT · 4° Año - B (Técnica)", 25],
      ["1° Año - A", 100],
      ["s3", 100],
    ]);
  });

  it("por materia: abreviatura o nombre, con más ausencias primero", () => {
    expect(stats.bySubject.map((s) => s.subject)).toEqual(["ING", "Matemática"]);
  });

  it("los que más faltan, con nombre o un texto de respaldo", () => {
    expect(stats.topAbsentees).toEqual([
      { studentId: "e1", fullName: "Ana Gil", absences: 3, total: 4, rate: 75 },
      { studentId: "e2", fullName: "Sin nombre", absences: 1, total: 4, rate: 25 },
      { studentId: "e3", fullName: "Estudiante", absences: 1, total: 2, rate: 50 },
    ]);
  });
});

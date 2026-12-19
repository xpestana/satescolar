/**
 * School attendance dashboard: turns what `get_school_attendance_stats` returns into the data of
 * each chart (supabase/migrations/20261219120000_unbounded_reads_rpcs.sql). The database counts;
 * labels, order and formats stay here, as the screen had them.
 */
import { format } from "date-fns";
import { sectionDisplayName } from "@/lib/gradeLevels";

export interface SchoolAttendanceSummary {
  totalRecords: number;
  totalPresent: number;
  totalAbsent: number;
  attendanceRate: number;
}

export interface AttendanceTrendPoint {
  date: string;
  present: number;
  absent: number;
}

export interface AttendanceBySectionPoint {
  section: string;
  present: number;
  absent: number;
  rate: number;
}

export interface AttendanceBySubjectPoint {
  subject: string;
  absent: number;
  present: number;
}

export interface TopAbsentee {
  studentId: string;
  fullName: string;
  absences: number;
  total: number;
  rate: number;
}

export interface SchoolAttendanceStats {
  summary: SchoolAttendanceSummary;
  trend: AttendanceTrendPoint[];
  bySection: AttendanceBySectionPoint[];
  bySubject: AttendanceBySubjectPoint[];
  topAbsentees: TopAbsentee[];
}

/** What the database function returns. */
export interface RawAttendanceStats {
  total: number;
  present: number;
  trend: { date: string; present: number; absent: number }[];
  by_section: {
    section_id: string;
    subject_id: string | null;
    present: number;
    absent: number;
    section_name: string | null;
    grade_level: string | null;
    is_technical: boolean | null;
    subject_name: string | null;
    subject_abbreviation: string | null;
  }[];
  by_subject: {
    subject_id: string;
    present: number;
    absent: number;
    subject_name: string | null;
    subject_abbreviation: string | null;
  }[];
  top_absentees: {
    student_id: string;
    absences: number;
    total: number;
    name: Record<string, string> | null;
  }[];
}

const GRADE_LABELS: Record<string, string> = {
  pre_maternal: "Pre-Maternal", maternal: "Maternal", inicial: "Inicial",
  primaria: "Primaria", media_general: "Media General", media_tecnica: "Media Técnica",
  i_nivel: "I Nivel", ii_nivel: "II Nivel", iii_nivel: "III Nivel",
  "1_grado": "1° Grado", "2_grado": "2° Grado", "3_grado": "3° Grado",
  "4_grado": "4° Grado", "5_grado": "5° Grado", "6_grado": "6° Grado",
  "1_ano": "1° Año", "2_ano": "2° Año", "3_ano": "3° Año",
  "4_ano": "4° Año", "5_ano": "5° Año", "6_ano": "6° Año",
};

const percent = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

export function toAttendanceStats(raw: RawAttendanceStats): SchoolAttendanceStats {
  const total = raw.total ?? 0;
  const present = raw.present ?? 0;

  const bySection = (raw.by_section ?? [])
    .map((r) => {
      const sectionLabel = r.section_name !== null
        ? `${GRADE_LABELS[r.grade_level ?? ""] ?? r.grade_level} - ${sectionDisplayName({ name: r.section_name, is_technical: !!r.is_technical })}`
        : r.section_id;
      const subjectLabel = r.subject_id ? r.subject_abbreviation || r.subject_name : null;
      return {
        section: subjectLabel ? `${subjectLabel} · ${sectionLabel}` : sectionLabel,
        present: r.present,
        absent: r.absent,
        rate: percent(r.present, r.present + r.absent),
      };
    })
    .sort((a, b) => a.rate - b.rate);

  const bySubject = (raw.by_subject ?? [])
    .map((r) => ({
      subject: r.subject_abbreviation || r.subject_name || r.subject_id,
      present: r.present,
      absent: r.absent,
    }))
    .sort((a, b) => b.absent - a.absent);

  const topAbsentees = (raw.top_absentees ?? []).map((r) => {
    const n = r.name;
    const fullName = n
      ? [n.primer_nombre, n.segundo_nombre, n.primer_apellido, n.segundo_apellido].filter(Boolean).join(" ") || "Sin nombre"
      : "Estudiante";
    return {
      studentId: r.student_id,
      fullName,
      absences: r.absences,
      total: r.total,
      rate: Math.round((r.absences / r.total) * 100),
    };
  });

  return {
    summary: {
      totalRecords: total,
      totalPresent: present,
      totalAbsent: total - present,
      attendanceRate: percent(present, total),
    },
    trend: (raw.trend ?? []).map((t) => ({
      date: format(new Date(t.date + "T12:00:00"), "dd/MM"),
      present: t.present,
      absent: t.absent,
    })),
    bySection,
    bySubject,
    topAbsentees,
  };
}

import { useQuery } from "@tanstack/react-query";
import { format, startOfWeek, startOfMonth } from "date-fns";
import { callRpc } from "@/lib/rpc";
import { toAttendanceStats, type RawAttendanceStats } from "@/lib/attendanceStats";

export type {
  SchoolAttendanceSummary,
  AttendanceTrendPoint,
  AttendanceBySectionPoint,
  AttendanceBySubjectPoint,
  TopAbsentee,
  SchoolAttendanceStats,
} from "@/lib/attendanceStats";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AttendancePeriod = "today" | "week" | "month" | "custom";

export function getDateRange(period: AttendancePeriod, customFrom?: string, customTo?: string) {
  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");

  switch (period) {
    case "today":
      return { dateFrom: todayStr, dateTo: todayStr };
    case "week": {
      const monday = startOfWeek(today, { weekStartsOn: 1 });
      return { dateFrom: format(monday, "yyyy-MM-dd"), dateTo: todayStr };
    }
    case "month": {
      const first = startOfMonth(today);
      return { dateFrom: format(first, "yyyy-MM-dd"), dateTo: todayStr };
    }
    case "custom":
      return {
        dateFrom: customFrom ?? todayStr,
        dateTo: customTo ?? todayStr,
      };
  }
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

/**
 * Every chart of the attendance dashboard for a date range, counted in the database in one
 * request (get_school_attendance_stats). Before, five queries downloaded every record of the
 * range and lost those past row 1,000 (docs/RENDIMIENTO.md, H3).
 */
export function useSchoolAttendanceStats(schoolId: string | undefined, dateFrom: string, dateTo: string) {
  return useQuery({
    queryKey: ["school-attendance-stats", schoolId, dateFrom, dateTo],
    queryFn: async () => {
      const { data, error } = await callRpc<RawAttendanceStats>("get_school_attendance_stats", {
        _school_id: schoolId,
        _date_from: dateFrom,
        _date_to: dateTo,
      });
      if (error) throw error;
      return toAttendanceStats(data as RawAttendanceStats);
    },
    enabled: !!schoolId,
  });
}

import { toast } from "sonner";
import type { EnrollmentListColumns } from "@/hooks/enrollments/useEnrollmentListColumns";
import { fetchEnrollmentFamilyContext, fetchEnrollmentListPage } from "@/hooks/useEnrollmentListPage";
import { useGeoNames } from "@/hooks/useGeoNames";
import { usePdfSchoolBranding } from "@/hooks/usePdfSchoolBranding";
import { enrollmentExportTable } from "@/lib/enrollments/listColumns";
import { downloadExcel, downloadPDF } from "@/lib/export-utils";
import type { EnrollmentListFilters } from "@/lib/studentLists/enrollmentListPage";

const TITLE = "Inscripciones";

/** Exports every student the filters match, not only the page on screen, with the visible columns. */
export function useEnrollmentExport(
  schoolId: string | null | undefined,
  year: { id: string; year_range: string } | null,
  filters: EnrollmentListFilters,
  { isVisible, dynamicColumns }: Pick<EnrollmentListColumns, "isVisible" | "dynamicColumns">,
) {
  const geoNames = useGeoNames();
  const { school, schoolInfo, headerConfig, footerConfig } = usePdfSchoolBranding(schoolId);

  return async (format: "PDF" | "Excel") => {
    if (!schoolId) return;
    try {
      toast.info(`Generando ${format}...`);
      const { rows: students } = await fetchEnrollmentListPage(schoolId, year, filters, null);
      const context = await fetchEnrollmentFamilyContext([...new Set(students.map((s) => s.family_id))]);
      const lookup = {
        representatives: new Map(context.representatives.map((r) => [r.family_id, r])),
        families: new Map(context.families.map((f) => [f.id as string, f])),
      };
      const { columns, rows } = enrollmentExportTable(students, isVisible, dynamicColumns, lookup, geoNames);

      if (format === "Excel") {
        downloadExcel(columns, rows, TITLE);
      } else {
        // This report has always printed the school's name as it is registered, without a prefix
        const letterhead = school && schoolInfo ? { ...schoolInfo, name: school.name } : undefined;
        await downloadPDF(columns, rows, TITLE, letterhead, headerConfig, footerConfig);
      }
      toast.success(`${format} generado correctamente`);
    } catch (err) {
      console.error(`Error exporting enrollments to ${format}:`, err);
      toast.error(`Error al generar el ${format}`);
    }
  };
}

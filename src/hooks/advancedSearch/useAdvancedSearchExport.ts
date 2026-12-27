import { toast } from "sonner";
import { fetchAdvancedSearchPage } from "@/hooks/advancedSearch/useAdvancedSearchPage";
import { useGeoNames } from "@/hooks/useGeoNames";
import { usePdfSchoolBranding } from "@/hooks/usePdfSchoolBranding";
import {
  SEARCH_TYPE_LABELS,
  searchCellText,
  type SearchColumn,
  type SearchFormType,
} from "@/lib/advancedSearch/columns";
import type { AdvancedSearchFilters } from "@/lib/advancedSearch/searchPage";
import { downloadCSV, downloadExcel, downloadPDF } from "@/lib/export-utils";

export type ExportFormat = "csv" | "excel" | "pdf";

/** Exports every match of the search (not only the page on screen) with the chosen columns. */
export function useAdvancedSearchExport(
  schoolId: string | null | undefined,
  formType: SearchFormType,
  filters: AdvancedSearchFilters,
  columns: SearchColumn[],
) {
  const geoNames = useGeoNames();
  const { schoolInfo, headerConfig, footerConfig } = usePdfSchoolBranding(schoolId);

  return async (format: ExportFormat) => {
    if (!schoolId) return;
    try {
      const { rows: people } = await fetchAdvancedSearchPage(formType, schoolId, filters, null);
      const rows = people.map((person) =>
        Object.fromEntries(columns.map((c) => [c.key, searchCellText(person, c, geoNames)])),
      );
      const title = SEARCH_TYPE_LABELS[formType];
      if (format === "csv") downloadCSV(columns, rows, title);
      else if (format === "excel") downloadExcel(columns, rows, title);
      else await downloadPDF(columns, rows, title, schoolInfo, headerConfig, footerConfig);
    } catch (err) {
      console.error("Error exporting search results:", err);
      toast.error("Error al exportar. Intente nuevamente.");
    }
  };
}

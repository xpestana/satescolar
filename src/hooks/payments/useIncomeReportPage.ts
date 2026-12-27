import { useQuery } from "@tanstack/react-query";
import { INCOME_PAGE_SIZE, incomePageArgs, parseIncomePage, type IncomePage, type IncomePageRequest } from "@/lib/incomeReportPage";
import { callRpc } from "@/lib/rpc";

/** Invoices of the Ingresos report from the database; `limit` null brings every match (Excel). */
export async function fetchIncomePage(request: IncomePageRequest, limit: number | null, offset = 0): Promise<IncomePage> {
  const { data, error } = await callRpc<unknown>("get_income_report_page", incomePageArgs(request, limit, offset));
  if (error) throw error;
  return parseIncomePage(data);
}

/**
 * One page of the Ingresos report. The database filters, adds up and pages, so the screen only
 * downloads what it shows. The previous page stays on screen meanwhile, except when the school or
 * the year changes: it would show amounts of another year.
 */
export function useIncomeReportPage(request: Partial<IncomePageRequest> & Omit<IncomePageRequest, "schoolId" | "schoolYearId">, page: number) {
  const { schoolId, schoolYearId } = request;
  const full = { ...request, schoolId: schoolId ?? "", schoolYearId: schoolYearId ?? "" };
  const offset = (page - 1) * INCOME_PAGE_SIZE;
  return useQuery({
    queryKey: ["incomes-report", schoolId, schoolYearId, incomePageArgs(full, INCOME_PAGE_SIZE, offset)],
    enabled: !!schoolId && !!schoolYearId,
    // A payment registered a moment ago must be here when the screen opens
    staleTime: 0,
    placeholderData: (previous: IncomePage | undefined, query) =>
      query?.queryKey[1] === schoolId && query?.queryKey[2] === schoolYearId ? previous : undefined,
    queryFn: () => fetchIncomePage(full, INCOME_PAGE_SIZE, offset),
  });
}

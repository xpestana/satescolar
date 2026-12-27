import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PAGE_SIZE, type PaymentsReportFilters } from "@/lib/paymentsReport";
import {
  buildReportPage,
  paymentsReportArgs,
  reportTotals,
  type PaymentsReportPageData,
  type PaymentsReportSort,
} from "@/lib/paymentsReportPage";
import { callRpc } from "@/lib/rpc";

export interface PlanOption { id: string; name: string }
export interface MethodOption { id: string; label: string }

async function fetchReportPage(args: Record<string, unknown>): Promise<PaymentsReportPageData> {
  const { data, error } = await callRpc<PaymentsReportPageData>("get_payments_report_page", args);
  if (error) throw error;
  if (!data) throw new Error("El reporte no devolvió datos");
  return data;
}

/**
 * One page of the Reporte de Pagos. The database filters, sorts, adds up and pages, so the screen
 * only downloads the invoices it shows. The previous page stays on screen meanwhile, except when
 * the school or the year changes: it would show amounts of another year.
 */
export function usePaymentsReportPage(
  schoolId: string | null | undefined,
  schoolYearId: string | null | undefined,
  filters: PaymentsReportFilters,
  sort: PaymentsReportSort,
  page: number,
) {
  const enabled = !!schoolId && !!schoolYearId;
  const argsFor = (limit: number | null, offset: number) =>
    paymentsReportArgs(schoolId ?? "", schoolYearId ?? "", filters, sort, limit, offset);
  const pageArgs = argsFor(PAGE_SIZE, (page - 1) * PAGE_SIZE);

  const query = useQuery({
    queryKey: ["payments-report", schoolId, schoolYearId, pageArgs],
    enabled,
    // A payment registered a moment ago must be here when the screen opens
    staleTime: 0,
    placeholderData: (previous: PaymentsReportPageData | undefined, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId && previousQuery?.queryKey[2] === schoolYearId ? previous : undefined,
    queryFn: () => fetchReportPage(pageArgs),
  });

  const { data: methods = [], isLoading: methodsLoading } = useQuery({
    queryKey: ["payments-report-methods", schoolId],
    queryFn: async () => {
      const { data, error } = await supabase.from("school_payment_methods").select("id, label").eq("school_id", schoolId!);
      if (error) throw error;
      return (data || []) as MethodOption[];
    },
    enabled: !!schoolId,
  });

  // Opciones del filtro "Plan": los planes son por año escolar, así que solo los del año del reporte
  const { data: plans = [] } = useQuery({
    queryKey: ["payments-report-plans", schoolId, schoolYearId],
    queryFn: async () => {
      const { data, error } = await supabase.from("payment_plans")
        .select("id, name").eq("school_id", schoolId!).eq("school_year_id", schoolYearId!).order("name");
      if (error) throw error;
      return (data || []) as PlanOption[];
    },
    enabled,
  });

  const methodLabels = useMemo(() => Object.fromEntries(methods.map((m) => [m.id, m.label])), [methods]);
  const { data } = query;
  const pageRows = useMemo(() => buildReportPage(data, methodLabels), [data, methodLabels]);
  const totals = useMemo(() => reportTotals(data), [data]);

  return {
    ...pageRows,
    total: data?.total,
    totals,
    conceptTypes: data?.concept_types ?? [],
    currencies: data?.currencies ?? [],
    plans,
    methods,
    methodLabels,
    isLoading: query.isLoading || methodsLoading,
    isUpdating: query.isPlaceholderData,
    error: query.error,
    /** Every invoice that matches the filters, for the Excel. */
    fetchAll: async () => {
      const all = await fetchReportPage(argsFor(null, 0));
      return { rows: buildReportPage(all, methodLabels).rows, totals: reportTotals(all) };
    },
  };
}

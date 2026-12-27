import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolId } from "@/hooks/useSchoolId";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { DashboardSkeleton } from "@/components/ui/loading-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/ui/data-pagination";
import { BarChart3, Download, Loader2 } from "lucide-react";
import { exportIncomesExcel } from "@/lib/incomesExcel";
import { SchoolYearSelect } from "@/components/payments/SchoolYearSelect";
import { useSchoolYearSelection } from "@/hooks/useSchoolYearSelection";
import { CurrencySwitch } from "@/components/payments/CurrencySwitch";
import { IncomeReportTable } from "@/components/payments/IncomeReportTable";
import { useDisplayCurrency } from "@/hooks/payments/useDisplayCurrency";
import { fetchIncomePage, useIncomeReportPage } from "@/hooks/payments/useIncomeReportPage";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useLastPageFallback } from "@/hooks/useLastPageFallback";
import { usePageForFilters } from "@/hooks/usePageForFilters";
import { useToast } from "@/hooks/use-toast";
import { formatNumber } from "@/lib/displayCurrency";
import { EMPTY_INCOME_FILTERS, INCOME_PAGE_SIZE } from "@/lib/incomeReportPage";

const MONTH_NAMES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

const formatMonthLabel = (yyyymm: string) => {
  const [year, month] = yyyymm.split("-");
  return `${MONTH_NAMES[parseInt(month) - 1]} ${year}`;
};

/**
 * Ingresos (`/pagos/ingresos`): cuadre de lo cobrado en un año escolar, una fila por factura no
 * anulada. La base filtra, suma y pagina (`get_income_report_page`).
 */
export default function IncomesReport() {
  const { schoolId, isLoading: schoolLoading } = useSchoolId();
  const [currency] = useDisplayCurrency(schoolId);
  const [filters, setFilters] = useState(EMPTY_INCOME_FILTERS);
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  const { data: schoolName = "" } = useQuery({
    queryKey: ["school-name", schoolId],
    queryFn: async () => {
      const { data } = await supabase.from("schools").select("name").eq("id", schoolId!).maybeSingle();
      return data?.name ?? "";
    },
    enabled: !!schoolId,
  });

  // Mismo selector (y año recordado) que el resto de pantallas de pagos
  const { schoolYears: years, selectedYearId, setSelectedYearId, selectedYear, isLoading: yearsLoading } =
    useSchoolYearSelection(schoolId);

  // The month belongs to the year it was chosen in: another year starts with all of its months
  const [monthChoice, setMonthChoice] = useState({ yearId: "", month: "" });
  const filterMonth = monthChoice.yearId === selectedYearId ? monthChoice.month : "";
  const setFilterMonth = (month: string) => setMonthChoice({ yearId: selectedYearId, month });

  // The "≥ monto" filters compare in the currency on screen
  const request = {
    schoolId, schoolYearId: selectedYearId, month: filterMonth, currency, filters: useDebouncedValue(filters),
  };
  const [page, setPage] = usePageForFilters(JSON.stringify(request));
  const { data, isLoading, isPlaceholderData, error } = useIncomeReportPage(request, page);
  useLastPageFallback(page, setPage, isPlaceholderData ? undefined : data?.total, INCOME_PAGE_SIZE);

  const total = data?.total ?? 0;
  const withoutRate = data?.withoutRate ?? 0;
  const shownTotals = currency === "USD" ? data?.totalsUsd : data?.totalsVes;
  const unit = currency === "USD" ? "USD" : "VES";

  const yearLabel = selectedYear?.year_range ?? "";
  const handleExport = async () => {
    if (!schoolId) return;
    setExporting(true);
    try {
      const all = await fetchIncomePage({ ...request, schoolId, schoolYearId: selectedYearId, filters }, null);
      const monthLabel = filterMonth ? formatMonthLabel(filterMonth) : "Todos los meses";
      const safe = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
      const parts = ["Ingresos", safe(yearLabel), safe(filterMonth || "todos")].filter(Boolean);
      exportIncomesExcel(
        all.rows,
        { ...all.totalsVes, totalUsd: all.totalsUsd.total, sinTasa: all.withoutRate },
        { schoolName, yearLabel, monthLabel },
        parts.join("_"),
      );
    } catch (e) {
      toast({
        title: "No se pudo generar el Excel",
        description: e instanceof Error ? e.message : "Intente de nuevo.",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  if (schoolLoading || !schoolId) return <DashboardLayout><DashboardSkeleton /></DashboardLayout>;

  return (
    <DashboardLayout>
      <PageHeader
        title="Ingresos"
        breadcrumbs={[{ label: "Pagos" }, { label: "Ingresos" }]}
        actions={<CurrencySwitch schoolId={schoolId} variant="header" />}
      />

      <SchoolYearSelect
        years={years}
        value={selectedYearId}
        onChange={setSelectedYearId}
        isLoading={yearsLoading}
        inactiveWarning="Está viendo los ingresos del año {year}, que no es el año en curso"
      />

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">Mes:</span>
          <Select value={filterMonth || "__all__"} onValueChange={(v) => setFilterMonth(v === "__all__" ? "" : v)}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Todos los meses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos los meses</SelectItem>
              {(data?.months ?? []).map((m) => (
                <SelectItem key={m} value={m}>{formatMonthLabel(m)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto gap-2"
          onClick={handleExport}
          disabled={exporting || total === 0}
          title="Descargar el detalle de pagos en Excel"
        >
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          Descargar Excel
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
        {[
          { label: "Total Ingresos", value: shownTotals?.total ?? 0 },
          { label: "Mensualidad", value: shownTotals?.mensualidad ?? 0 },
          { label: "Inscripción", value: shownTotals?.inscripcion ?? 0 },
          { label: "Seguro Escolar", value: shownTotals?.seguro ?? 0 },
          { label: "Otros", value: shownTotals?.otros ?? 0 },
        ].map(({ label, value }) => (
          <Card key={label}>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground mb-1">{label}</p>
              <p className="text-base font-bold font-mono">{formatNumber(value)} <span className="text-xs font-normal text-muted-foreground">{unit}</span></p>
            </CardContent>
          </Card>
        ))}
      </div>
      {currency === "USD" && withoutRate > 0 && (
        <p className="text-xs text-amber-700 dark:text-amber-400 -mt-2 mb-4">
          {withoutRate} factura(s) antigua(s) sin tasa guardada no se cuentan en dólares.
        </p>
      )}
      {currency === "USD" && (
        <p className="text-xs text-muted-foreground -mt-2 mb-4">
          Cada factura se pasa a dólares con la tasa BCV del día en que se cobró.
        </p>
      )}

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Detalle de Pagos
            {data && <Badge variant="outline">{total} registros</Badge>}
            {filterMonth && <Badge variant="secondary">{formatMonthLabel(filterMonth)}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-2">
          {error ? (
            <p className="py-12 text-center text-sm text-destructive">
              No se pudieron cargar los ingresos: {error.message}
            </p>
          ) : isLoading || yearsLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : (
            <div className={isPlaceholderData ? "opacity-60 transition-opacity" : undefined}>
              <IncomeReportTable rows={data?.rows ?? []} filters={filters} onFiltersChange={setFilters} currency={currency} />
              <Pagination
                currentPage={page}
                totalPages={Math.max(1, Math.ceil(total / INCOME_PAGE_SIZE))}
                onPageChange={setPage}
                totalItems={total}
                itemsPerPage={INCOME_PAGE_SIZE}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}

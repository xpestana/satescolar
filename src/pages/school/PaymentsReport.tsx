import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolId } from "@/hooks/useSchoolId";
import { useSchoolYearSelection } from "@/hooks/useSchoolYearSelection";
import { usePaymentsReportData } from "@/hooks/payments/usePaymentsReportData";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { DashboardSkeleton } from "@/components/ui/loading-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SchoolYearSelect } from "@/components/payments/SchoolYearSelect";
import { PaymentsReportFilters } from "@/components/payments/PaymentsReportFilters";
import { PaymentsReportTable } from "@/components/payments/PaymentsReportTable";
import { exportPaymentsReportExcel } from "@/lib/paymentsReportExcel";
import { printInvoiceOverlay } from "@/components/payments/InvoiceOverlayPrint";
import { buildInvoiceData } from "@/lib/buildInvoiceData";
import { downloadPaymentReceiptWithNotice, emailPaymentReceiptWithNotice } from "@/hooks/payments/paymentReceiptActions";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/use-toast";
import { CurrencySwitch } from "@/components/payments/CurrencySwitch";
import { useDisplayCurrency } from "@/hooks/payments/useDisplayCurrency";
import type { InvoiceTemplate } from "@/pages/school/InvoiceTemplateConfig";
import { Download, ChevronLeft, ChevronRight } from "lucide-react";
import {
  EMPTY_FILTERS,
  PAGE_SIZE,
  filterPaymentRows,
  hasActiveFilters,
  pageCount,
  paginate,
  sortPaymentRows,
  summarizePaymentRows,
  type PaymentsReportFilters as Filters,
  type PaymentsReportSortKey,
  type SortDirection,
} from "@/lib/paymentsReport";

const fmt = (n: number | undefined) => (n ?? 0).toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Reporte de Pagos (`/pagos/reporte`): consulta transversal de todo lo cobrado, descontado y
 * exonerado en un año escolar, con búsqueda, filtros avanzados, orden por columna, paginación
 * y exportación a Excel de lo que esté en pantalla.
 */
export default function PaymentsReport() {
  const { schoolId, isLoading: schoolLoading } = useSchoolId();
  const [currency] = useDisplayCurrency(schoolId);
  const inUsd = currency === "USD";
  const { schoolYears, selectedYearId, setSelectedYearId, selectedYear, isLoading: yearsLoading } =
    useSchoolYearSelection(schoolId);

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortKey, setSortKey] = useState<PaymentsReportSortKey>("invoiceNumber");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [page, setPage] = useState(1);

  const { toast } = useToast();
  const { rows, paymentsById, context, isLoading, plans, methods } = usePaymentsReportData(schoolId, selectedYearId);

  const { data: schoolName = "" } = useQuery({
    queryKey: ["school-name", schoolId],
    queryFn: async () => {
      const { data } = await supabase.from("schools").select("name").eq("id", schoolId!).maybeSingle();
      return data?.name ?? "";
    },
    enabled: !!schoolId,
  });

  // Plantilla de factura activa: es la que define el tamaño del papel y la posición de cada
  // dato, para que lo impreso calce sobre el formato preimpreso del colegio (ver /formatos).
  const { data: activeTemplate } = useQuery({
    queryKey: ["active-invoice-template", schoolId],
    queryFn: async () => {
      const { data } = await supabase
        .from("invoice_templates")
        .select("*")
        .eq("school_id", schoolId!)
        .eq("is_active", true)
        .maybeSingle();
      return data as unknown as InvoiceTemplate | null;
    },
    enabled: !!schoolId,
  });

  const methodLabel = (raw: string) => context.methodLabels[raw] || raw || "—";

  /** Estudiantes cubiertos por la factura, en orden y sin repetir. */
  const paymentStudentIds = (payment: { student_id?: string | null; payment_items?: { student_id?: string | null }[] | null }) => {
    const ids = new Set<string>();
    if (payment.student_id) ids.add(payment.student_id);
    (payment.payment_items || []).forEach((it) => { if (it.student_id) ids.add(it.student_id); });
    return [...ids];
  };

  /** Nombre del estudiante (o de los hijos) que encabeza la factura y el recibo. */
  const paymentStudentNames = (payment: { student_id?: string | null; payment_items?: { student_id?: string | null }[] | null }) =>
    paymentStudentIds(payment).map((id) => context.studentNames[id]).filter(Boolean).join(" / ");

  const handlePrintInvoice = (paymentId: string) => {
    const payment = paymentsById.get(paymentId);
    if (!payment) return;
    if (!activeTemplate) {
      toast({
        title: "Sin plantilla activa",
        description: "Configure y active una plantilla de factura en Formatos > Formato de Facturas.",
        variant: "destructive",
      });
      return;
    }
    // Un bloque por hijo: si la factura cubre a varios, cada uno lleva su grado y sección
    const students = paymentStudentIds(payment).map((id) => ({
      name: context.studentNames[id] || "",
      gradeLevel: context.studentGradeLevels[id] || "",
      sectionName: context.studentSections[id] || "",
    }));
    const data = buildInvoiceData(
      payment,
      paymentStudentNames(payment),
      students[0]?.gradeLevel || "",
      students[0]?.sectionName || "",
      methodLabel,
      students,
    );
    printInvoiceOverlay(activeTemplate, data);
  };

  const handleDownloadReceipt = (paymentId: string) => void downloadPaymentReceiptWithNotice(paymentId);

  // Reenvío del recibo por correo (el registro ya lo envía solo al guardar el pago)
  const { has: hasPermission } = usePermissions();
  const [emailingReceiptId, setEmailingReceiptId] = useState<string | null>(null);
  const handleEmailReceipt = async (paymentId: string) => {
    setEmailingReceiptId(paymentId);
    try {
      await emailPaymentReceiptWithNotice(paymentId);
    } finally {
      setEmailingReceiptId(null);
    }
  };

  // Catálogos derivados de los propios datos, para no ofrecer filtros vacíos
  const conceptTypes = useMemo(
    () => Array.from(new Set(rows.flatMap((r) => r.conceptTypes).filter(Boolean))).sort(),
    [rows],
  );
  const currencies = useMemo(
    () => Array.from(new Set(rows.flatMap((r) => r.conceptCurrencies).filter(Boolean))).sort(),
    [rows],
  );

  const filtered = useMemo(() => filterPaymentRows(rows, filters), [rows, filters]);
  const sorted = useMemo(() => sortPaymentRows(filtered, sortKey, sortDirection), [filtered, sortKey, sortDirection]);
  const totals = useMemo(() => summarizePaymentRows(sorted), [sorted]);
  const totalPages = pageCount(sorted.length);
  const visible = useMemo(() => paginate(sorted, page), [sorted, page]);

  const activeFilters = hasActiveFilters(filters);
  const activeFilterCount = useMemo(
    () => (Object.keys(EMPTY_FILTERS) as (keyof Filters)[])
      .filter((key) => key !== "search" && filters[key] !== EMPTY_FILTERS[key]).length,
    [filters],
  );

  // Volver a la primera página cuando cambian los datos mostrados
  useEffect(() => { setPage(1); }, [filters, sortKey, sortDirection, selectedYearId]);
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [page, totalPages]);

  const handleSort = (key: PaymentsReportSortKey) => {
    if (key === sortKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDirection("asc");
  };

  const handleExport = () => {
    const safe = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
    const yearLabel = selectedYear?.year_range ?? "";
    const parts = ["Reporte-de-Pagos", safe(yearLabel), activeFilters ? "filtrado" : "todos"].filter(Boolean);
    exportPaymentsReportExcel(
      sorted,
      totals,
      {
        schoolName,
        yearLabel,
        filtersLabel: activeFilters ? "Con filtros aplicados" : "Sin filtros (todos los pagos del año)",
      },
      parts.join("_"),
    );
  };

  if (schoolLoading || !schoolId) return <DashboardLayout><DashboardSkeleton /></DashboardLayout>;

  return (
    <DashboardLayout>
      <PageHeader
        title="Reporte de Pagos"
        breadcrumbs={[{ label: "Pagos", href: "/pagos" }, { label: "Reporte de Pagos" }]}
        actions={<CurrencySwitch schoolId={schoolId} variant="header" />}
      />

      <SchoolYearSelect
        years={schoolYears}
        value={selectedYearId}
        onChange={setSelectedYearId}
        isLoading={yearsLoading}
        inactiveWarning="Está consultando el año {year}, que no es el año en curso."
      />

      <PaymentsReportFilters
        filters={filters}
        onChange={setFilters}
        plans={plans}
        methods={methods}
        conceptTypes={conceptTypes}
        currencies={currencies}
        activeCount={activeFilterCount}
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Facturas</p><p className="text-lg font-bold">{totals.payments}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Conceptos</p><p className="text-lg font-bold">{totals.lines}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Cobrado ({currency})</p><p className="text-lg font-bold">{fmt(inUsd ? totals.amountUsd : totals.amountVes)}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Descuentos ({currency})</p><p className="text-lg font-bold text-emerald-700 dark:text-emerald-400">{fmt(inUsd ? totals.discountUsd : totals.discountVes)}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Exonerado ({currency})</p><p className="text-lg font-bold text-purple-700 dark:text-purple-400">{fmt(inUsd ? totals.exoneratedUsd : totals.exoneratedVes)}</p></CardContent></Card>
      </div>
      {inUsd && (
        <p className="-mt-2 mb-4 text-xs text-muted-foreground">
          Cada factura se pasa a dólares con la tasa BCV del día en que se cobró.
          {(totals.withoutRate ?? 0) > 0 && ` ${totals.withoutRate} factura(s) antigua(s) sin tasa no se cuentan.`}
        </p>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {sorted.length === 0
            ? "Sin resultados"
            : `Mostrando ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, sorted.length)} de ${sorted.length} factura(s)`}
          {activeFilters && " (filtrado)"}
        </p>
        <Button variant="outline" className="gap-2" onClick={handleExport} disabled={sorted.length === 0}>
          <Download className="h-4 w-4" />
          Descargar Excel
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : (
            <PaymentsReportTable
              rows={visible}
              sortKey={sortKey}
              sortDirection={sortDirection}
              onSort={handleSort}
              onPrintInvoice={handlePrintInvoice}
              onDownloadReceipt={handleDownloadReceipt}
              onEmailReceipt={hasPermission("payments.register") ? handleEmailReceipt : undefined}
              emailingReceiptId={emailingReceiptId}
              currency={currency}
            />
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" className="gap-1" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </Button>
          <span className="text-sm text-muted-foreground">Página {page} de {totalPages}</span>
          <Button variant="outline" size="sm" className="gap-1" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Siguiente
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </DashboardLayout>
  );
}

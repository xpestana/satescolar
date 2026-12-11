import { useMemo, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination } from "@/components/ui/data-pagination";
import { DashboardSkeleton } from "@/components/ui/loading-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, Loader2, Paperclip, RotateCcw, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useSchoolId } from "@/hooks/useSchoolId";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { usePdfSchoolBranding } from "@/hooks/usePdfSchoolBranding";
import {
  EMAIL_LOG_EXPORT_LIMIT,
  EMAIL_LOG_PAGE_SIZE,
  fetchPayrollEmailLogForExport,
  usePayrollEmailLog,
  usePayrollEmailLogSummary,
} from "@/hooks/payroll/usePayrollEmailLog";
import {
  ALL,
  EMAIL_KIND_LABELS,
  EMAIL_STATUS_LABELS,
  EMAIL_TRIGGER_LABELS,
  categoryLabel,
  defaultEmailLogFilters,
  formatLogDate,
  formatLogTime,
  type EmailLogFilters,
  type PayrollEmailLogRow,
} from "@/lib/payroll/emailLog";
import { CATEGORY_LABELS } from "@/lib/payroll/types";
import { resolveImageToPngDataUrl } from "@/lib/image-resolve";
import { triggerDownload } from "@/lib/export-utils";
import { EmailLogDetailDialog } from "@/components/payroll/EmailLogDetailDialog";
import { EmailStatusBadge } from "@/components/payroll/EmailStatusBadge";
import { PayrollGuide } from "@/components/payroll/PayrollGuide";
import { emailLogGuide } from "@/components/payroll/payrollGuides";

function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Record<string, string>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Todos</SelectItem>
          {Object.entries(options).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function SummaryTile({ label, value, className }: { label: string; value: number | undefined; className: string }) {
  return (
    <Card>
      <CardContent className="py-3 px-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-2xl font-semibold ${className}`}>{value ?? "—"}</p>
      </CardContent>
    </Card>
  );
}

export default function PayrollEmailLog() {
  const { schoolId, isLoading: schoolLoading } = useSchoolId();
  const { user } = useAuth();
  const { toast } = useToast();
  const { schoolInfo } = usePdfSchoolBranding(schoolId);

  const [draft, setDraft] = useState<EmailLogFilters>(() => defaultEmailLogFilters());
  const search = useDebouncedValue(draft.search, 350);
  const filters = useMemo(() => ({ ...draft, search }), [draft, search]);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<PayrollEmailLogRow | null>(null);
  const [exporting, setExporting] = useState(false);

  const list = usePayrollEmailLog(schoolId, filters, page);
  const summary = usePayrollEmailLogSummary(schoolId, filters);

  const update = (patch: Partial<EmailLogFilters>) => {
    setDraft((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const exportExcel = async () => {
    if (!schoolId) return;
    setExporting(true);
    try {
      const [{ buildEmailLogWorkbook, emailLogFileName, prepareReportLogo }, rows] = await Promise.all([
        import("@/lib/payroll/emailLogExcel"),
        fetchPayrollEmailLogForExport(schoolId, filters),
      ]);
      const logoUrl = schoolInfo?.logoUrl ? await resolveImageToPngDataUrl(schoolInfo.logoUrl) : null;
      const logo = logoUrl ? await prepareReportLogo(logoUrl) : null;
      const generatedBy = (user?.user_metadata?.full_name as string | undefined)?.trim() || user?.email || null;
      const buffer = await buildEmailLogWorkbook({ rows, filters, school: schoolInfo, logo, generatedBy });
      triggerDownload(
        new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
        emailLogFileName(filters)
      );
      if (rows.length >= EMAIL_LOG_EXPORT_LIMIT) {
        toast({ title: "Reporte parcial", description: `Se incluyeron los ${EMAIL_LOG_EXPORT_LIMIT} correos más recientes. Reduzca el rango de fechas para ver el resto.` });
      }
    } catch (e) {
      toast({ title: "No se pudo generar el Excel", description: e instanceof Error ? e.message : String(e), variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  if (schoolLoading || !schoolId) return <DashboardLayout><DashboardSkeleton /></DashboardLayout>;

  const rows = list.data?.rows ?? [];
  const total = list.data?.total ?? 0;

  return (
    <DashboardLayout>
      <PageHeader
        title="Correos enviados"
        breadcrumbs={[{ label: "Nómina", href: "/pagos/nomina" }, { label: "Correos enviados" }]}
        description="Recibos de pago, comprobantes de retención y reportes mensuales enviados por correo."
      />

      <PayrollGuide guide={emailLogGuide()} />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <SummaryTile label="Total" value={summary.data ? summary.data.sent + summary.data.failed + summary.data.skipped : undefined} className="" />
        <SummaryTile label={EMAIL_STATUS_LABELS.sent} value={summary.data?.sent} className="text-emerald-700" />
        <SummaryTile label={EMAIL_STATUS_LABELS.failed} value={summary.data?.failed} className="text-red-700" />
        <SummaryTile label={EMAIL_STATUS_LABELS.skipped} value={summary.data?.skipped} className="text-amber-700" />
      </div>

      <Card className="mb-4">
        <CardContent className="pt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs" htmlFor="email-log-search">Buscar</Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email-log-search"
                  className="pl-8 h-9"
                  placeholder="Nombre, correo, asunto o referencia"
                  value={draft.search}
                  onChange={(e) => update({ search: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs" htmlFor="email-log-from">Desde</Label>
              <Input id="email-log-from" type="date" className="h-9" value={draft.from} max={draft.to || undefined} onChange={(e) => update({ from: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs" htmlFor="email-log-to">Hasta</Label>
              <Input id="email-log-to" type="date" className="h-9" value={draft.to} min={draft.from || undefined} onChange={(e) => update({ to: e.target.value })} />
            </div>
            <FilterSelect label="Tipo" value={draft.kind} options={EMAIL_KIND_LABELS} onChange={(kind) => update({ kind })} />
            <FilterSelect label="Estado" value={draft.status} options={EMAIL_STATUS_LABELS} onChange={(status) => update({ status })} />
            <FilterSelect label="Categoría" value={draft.category} options={CATEGORY_LABELS} onChange={(category) => update({ category })} />
            <FilterSelect label="Origen" value={draft.trigger} options={EMAIL_TRIGGER_LABELS} onChange={(trigger) => update({ trigger })} />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => { setDraft(defaultEmailLogFilters()); setPage(1); }}>
              <RotateCcw className="h-4 w-4 mr-1" />Limpiar filtros
            </Button>
            <Button size="sm" onClick={exportExcel} disabled={exporting || total === 0}>
              {exporting ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Download className="h-4 w-4 mr-1" />}Descargar Excel
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Destinatario</TableHead>
                  <TableHead>Beneficiario</TableHead>
                  <TableHead>Asunto</TableHead>
                  <TableHead>Referencia</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Enviado por</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}><TableCell colSpan={8}><Skeleton className="h-6 w-full" /></TableCell></TableRow>
                  ))
                ) : list.isError ? (
                  <TableRow><TableCell colSpan={8} className="text-center text-destructive py-8">No se pudieron cargar los correos.</TableCell></TableRow>
                ) : rows.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No hay correos con estos filtros.</TableCell></TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow key={r.id} className="cursor-pointer" onClick={() => setSelected(r)}>
                      <TableCell className="whitespace-nowrap text-xs">
                        <div>{formatLogDate(r.created_at)}</div>
                        <div className="text-muted-foreground">{formatLogTime(r.created_at)}</div>
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">{EMAIL_KIND_LABELS[r.kind]}</TableCell>
                      <TableCell className="text-sm max-w-[14rem] truncate" title={[...r.recipients, ...r.bcc].join(", ")}>
                        {r.recipients.join(", ") || (r.bcc.length ? `${r.bcc.length} en copia oculta` : "—")}
                      </TableCell>
                      <TableCell className="text-sm">
                        <div>{r.beneficiary_name ?? "—"}</div>
                        {r.beneficiary_category && <div className="text-xs text-muted-foreground">{categoryLabel(r.beneficiary_category)}</div>}
                      </TableCell>
                      <TableCell className="text-sm max-w-[18rem]">
                        <span className="line-clamp-2">{r.subject || "—"}</span>
                        {r.attachments.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Paperclip className="h-3 w-3" />{r.attachments.length}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm font-mono whitespace-nowrap">{r.reference ?? "—"}</TableCell>
                      <TableCell><EmailStatusBadge status={r.status} /></TableCell>
                      <TableCell className="text-sm">
                        <div>{r.sent_by_name ?? (r.trigger === "cron" ? "Sistema" : "—")}</div>
                        <div className="text-xs text-muted-foreground">{EMAIL_TRIGGER_LABELS[r.trigger]}</div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          {total > EMAIL_LOG_PAGE_SIZE && (
            <div className="p-3 border-t">
              <Pagination
                currentPage={page}
                totalPages={Math.ceil(total / EMAIL_LOG_PAGE_SIZE)}
                onPageChange={setPage}
                totalItems={total}
                itemsPerPage={EMAIL_LOG_PAGE_SIZE}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <EmailLogDetailDialog row={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </DashboardLayout>
  );
}

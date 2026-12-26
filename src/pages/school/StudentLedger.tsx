import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardSkeleton } from "@/components/ui/loading-skeletons";
import { useSchoolId } from "@/hooks/useSchoolId";
import { useAuth } from "@/hooks/useAuth";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { CurrencySwitch } from "@/components/payments/CurrencySwitch";
import { RateCell } from "@/components/payments/RateCell";
import { useDisplayCurrency } from "@/hooks/payments/useDisplayCurrency";
import { useTodayRates } from "@/hooks/payments/useTodayRates";
import { formatAmount, formatNumber, inCurrency, invoiceUsdRate, ledgerRow, ledgerSummary } from "@/lib/displayCurrency";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search, FileText, Download, Ban, Eye } from "lucide-react";
import { downloadPaymentReceiptWithNotice } from "@/hooks/payments/paymentReceiptActions";
import { itemCoverageVes } from "@/lib/paymentItemDiscount";
import { conceptStatusLabel, conceptStatusVariant } from "@/lib/paymentStatus";
import { useConceptExonerations } from "@/hooks/payments/useConceptExonerations";
import { ExonerateConceptCell } from "@/components/payments/ExonerateConceptCell";
import { formatDateOnly } from "@/lib/dateUtils";
import { useBillingMode } from "@/hooks/useBillingMode";
import { FamilyLedgerView } from "@/components/payments/FamilyLedgerView";
import { SchoolYearSelect } from "@/components/payments/SchoolYearSelect";
import { useSchoolYearSelection } from "@/hooks/useSchoolYearSelection";
import { Pagination } from "@/components/ui/data-pagination";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useLastPageFallback } from "@/hooks/useLastPageFallback";
import { usePageForFilters } from "@/hooks/usePageForFilters";
import { LEDGER_PAGE_SIZE, useStudentLedgerPage, type LedgerStudentRow } from "@/hooks/payments/useStudentLedgerPage";
import { sectionDisplayName } from "@/lib/gradeLevels";

export default function StudentLedger() {
  const { schoolId, isLoading: schoolLoading } = useSchoolId();
  const { billingMode, isLoading: billingModeLoading } = useBillingMode(schoolId);
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedEnrollment, setSelectedEnrollment] = useState<LedgerStudentRow | null>(null);
  const selectedStudentId = selectedEnrollment?.student_id ?? null;
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidPaymentId, setVoidPaymentId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");

  // Mismo año que Registro de Pagos (se recuerda por colegio): así, tras cobrar una cuota de un
  // año anterior, el estado de cuenta muestra ese año y no rebota al activo.
  const { schoolYears, selectedYearId, setSelectedYearId, selectedYear, isLoading: yearsLoading } =
    useSchoolYearSelection(schoolId);

  // El estudiante abierto puede no estar inscrito en el otro año: se vuelve a la lista.
  useEffect(() => {
    setSelectedEnrollment(null);
  }, [selectedYearId]);

  const yearSelect = (
    <SchoolYearSelect
      years={schoolYears}
      value={selectedYearId}
      onChange={setSelectedYearId}
      isLoading={yearsLoading}
      inactiveWarning="Está viendo el estado de cuenta del año {year}, que no es el año en curso"
    />
  );

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [currentPage, setCurrentPage] = usePageForFilters(JSON.stringify([debouncedSearch, selectedYear?.id]));
  const { data: pageData, isLoading, isError, isPlaceholderData } = useStudentLedgerPage(
    billingModeLoading || billingMode === "family" ? null : schoolId, selectedYear?.id, debouncedSearch, currentPage,
  );
  const studentRows = pageData?.rows ?? [];
  const totalItems = pageData?.total ?? 0;
  useLastPageFallback(currentPage, setCurrentPage, isPlaceholderData ? undefined : pageData?.total, LEDGER_PAGE_SIZE);

  // Student payments
  const { data: payments = [] } = useQuery({
    queryKey: ["student-payments-ledger", selectedStudentId, schoolId, selectedYear?.id],
    queryFn: async () => {
      const { data } = await supabase.from("payments")
        .select("*, payment_items(*, payment_plan_concepts(concept_id, payment_concepts(id, name, lineage_id))), payment_method_entries(*)")
        .eq("student_id", selectedStudentId!)
        .eq("school_id", schoolId!)
        .eq("school_year_id", selectedYear!.id)
        .order("payment_date", { ascending: false });
      return data || [];
    },
    enabled: !!selectedStudentId && !!selectedYear?.id,
  });

  const { data: balances = [] } = useQuery({
    queryKey: ["student-balances-ledger", selectedStudentId, selectedYear?.id],
    queryFn: async () => {
      const { data } = await supabase.from("student_concept_balances")
        .select("*, payment_plan_concepts(payment_concepts(name))")
        .eq("student_id", selectedStudentId!)
        .eq("school_year_id", selectedYear!.id)
        .eq("school_id", schoolId!);
      return data || [];
    },
    enabled: !!selectedStudentId && !!selectedYear?.id,
  });

  const { data: schoolMethods = [] } = useQuery({
    queryKey: ["school-payment-methods-ledger", schoolId],
    queryFn: async () => {
      const { data } = await supabase.from("school_payment_methods").select("id, label").eq("school_id", schoolId!);
      return data || [];
    },
    enabled: !!schoolId,
  });
  const methodLabel = (raw: string) => {
    const found = schoolMethods.find((sm: any) => sm.id === raw);
    if (found) return found.label;
    if (!raw) return "—";
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  };

  const { byBalanceId: exonerationByBalance, revert } = useConceptExonerations({
    schoolId,
    schoolYearId: selectedYear?.id,
    studentIds: selectedStudentId ? [selectedStudentId] : [],
  });

  // In real dollars, or in Bs with what is owed at today's rate (switch of the header). Lo
  // exonerado vive dentro de paid_amount (invariante del ledger), pero no es dinero cobrado.
  const [currency] = useDisplayCurrency(schoolId);
  const { rates: todayRates } = useTodayRates(schoolId);
  const summary = ledgerSummary(balances as any[], Object.values(exonerationByBalance) as any[], todayRates, currency);
  const totalDebt = summary.pending;
  const totalPaid = summary.paid;

  const studentFd = selectedEnrollment?.students?.form_data as any;
  const studentName = studentFd ? [studentFd.primer_nombre, studentFd.segundo_nombre, studentFd.primer_apellido, studentFd.segundo_apellido].filter(Boolean).join(" ") : "";
  const gradeLevel = selectedEnrollment?.sections?.grade_level || "";
  const sectionName = sectionDisplayName(selectedEnrollment?.sections);

  // Void payment
  const voidMut = useMutation({
    mutationFn: async () => {
      if (!voidReason.trim()) throw new Error("El motivo es obligatorio");
      const { error } = await supabase.from("payments").update({
        status: "voided",
        void_reason: voidReason.trim(),
        voided_at: new Date().toISOString(),
        voided_by: user!.id,
      }).eq("id", voidPaymentId!);
      if (error) throw error;

      // Reverse balances
      const payment = payments.find((p: any) => p.id === voidPaymentId);
      if (payment?.payment_items) {
        for (const item of payment.payment_items) {
          const bal = balances.find((b: any) => b.plan_concept_id === item.plan_concept_id);
          if (bal) {
            // Se devuelve la cobertura completa: efectivo + descuento ad-hoc de esa línea
            const newPaid = Math.max(0, (bal.paid_amount || 0) - itemCoverageVes(item));
            const newBalance = (bal.total_amount || 0) - newPaid;
            await supabase.from("student_concept_balances").update({
              paid_amount: newPaid,
              balance: newBalance,
              status: newPaid <= 0 ? "pending" : newBalance <= 0 ? "paid" : "partial",
            }).eq("id", bal.id);
          }
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["student-payments-ledger"] });
      qc.invalidateQueries({ queryKey: ["student-balances-ledger"] });
      toast({ title: "Pago anulado" });
      setVoidOpen(false);
      setVoidReason("");
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  // Recibo propio del sistema (distinto de la factura impresa sobre el formato de /formatos)
  const generateReceipt = (payment: any) => void downloadPaymentReceiptWithNotice(payment.id);


  if (schoolLoading || !schoolId || billingModeLoading) return <DashboardLayout><DashboardSkeleton /></DashboardLayout>;

  // Modo familia: estado de cuenta consolidado por familia
  if (billingMode === "family") {
    return (
      <DashboardLayout>
        <PageHeader title="Estado de Cuenta" breadcrumbs={[{ label: "Pagos", href: "/pagos" }, { label: "Estado de Cuenta" }]} actions={<CurrencySwitch schoolId={schoolId} variant="header" />} />
        {yearSelect}
        {selectedYear?.id ? (
          // key: al cambiar de año se remonta, para no arrastrar la familia abierta del año anterior
          <FamilyLedgerView key={selectedYear.id} schoolId={schoolId} schoolYear={selectedYear} />
        ) : !yearsLoading && schoolYears.length === 0 ? (
          <Card><CardContent className="py-8 text-center text-muted-foreground">No hay años escolares configurados.</CardContent></Card>
        ) : (
          <div className="space-y-3 py-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        )}
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <PageHeader title="Estado de Cuenta" breadcrumbs={[{ label: "Pagos", href: "/pagos" }, { label: "Estado de Cuenta" }]} actions={<CurrencySwitch schoolId={schoolId} variant="header" />} />
      {yearSelect}

      {!selectedStudentId ? (
        <>
          <div className="mb-4">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Buscar estudiante..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
          <Card>
            <CardContent className="p-0">
              {isLoading ? <div className="space-y-3 my-6">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
                <Table>
                  <TableHeader><TableRow><TableHead>Estudiante</TableHead><TableHead>Cédula</TableHead><TableHead>Grado</TableHead><TableHead>Sección</TableHead><TableHead className="w-20"></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {studentRows.map((e) => {
                      const fd = e.students.form_data;
                      const name = [fd?.primer_nombre, fd?.primer_apellido].filter(Boolean).join(" ");
                      return (
                        <TableRow key={e.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedEnrollment(e)}>
                          <TableCell className="font-medium">{name}</TableCell>
                          <TableCell>{e.students?.document_id || "—"}</TableCell>
                          <TableCell>{e.sections?.grade_level}</TableCell>
                          <TableCell>{sectionDisplayName(e.sections)}</TableCell>
                          <TableCell><Button size="sm" variant="ghost"><Eye className="h-4 w-4" /></Button></TableCell>
                        </TableRow>
                      );
                    })}
                    {studentRows.length === 0 && (
                      <TableRow><TableCell colSpan={5} className={`text-center py-8 ${isError ? "text-destructive" : "text-muted-foreground"}`}>{isError ? "No se pudo cargar la lista. Recargue la página." : "No se encontraron estudiantes"}</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
              {totalItems > 0 && (
                <Pagination
                  currentPage={currentPage}
                  totalPages={Math.max(1, Math.ceil(totalItems / LEDGER_PAGE_SIZE))}
                  onPageChange={setCurrentPage}
                  totalItems={totalItems}
                  itemsPerPage={LEDGER_PAGE_SIZE}
                />
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <>
          <Button variant="outline" size="sm" className="mb-4" onClick={() => setSelectedEnrollment(null)}>← Volver</Button>

          {/* Student summary */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Estudiante</p><p className="font-bold">{studentName}</p></CardContent></Card>
            <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Total Cargos</p><p className="font-bold">{formatAmount(summary.total, currency)}</p></CardContent></Card>
            <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Total Pagado</p><p className="font-bold text-green-600">{formatAmount(totalPaid, currency)}</p></CardContent></Card>
            <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Saldo Pendiente</p><p className={`font-bold ${totalDebt > 0 ? "text-destructive" : "text-green-600"}`}>{formatAmount(totalDebt, currency)}</p></CardContent></Card>
          </div>

          {/* Concept Balances */}
          <Card className="mb-6">
            <CardHeader><CardTitle className="text-sm">Saldos por Concepto</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Concepto</TableHead><TableHead>Total ({currency})</TableHead><TableHead>Pagado ({currency})</TableHead><TableHead>Pendiente ({currency})</TableHead><TableHead>Estado</TableHead><TableHead>Exoneración</TableHead></TableRow></TableHeader>
                <TableBody>
                  {balances.map((b: any) => {
                    const exoneration = exonerationByBalance[b.id] || null;
                    const amounts = ledgerRow(b, todayRates, currency);
                    return (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium">{(b.payment_plan_concepts as any)?.payment_concepts?.name || "—"}</TableCell>
                      <TableCell>{formatNumber(amounts.total)}</TableCell>
                      <TableCell>{formatNumber(amounts.paid)}</TableCell>
                      <TableCell className="font-medium">{formatNumber(amounts.pending)}</TableCell>
                      <TableCell><Badge variant={conceptStatusVariant(b.status)}>{conceptStatusLabel(b.status)}</Badge></TableCell>
                      <TableCell>
                        {/* La exoneración se aplica al registrar el pago; aquí solo se ve y se puede quitar */}
                        <ExonerateConceptCell
                          conceptName={(b.payment_plan_concepts as any)?.payment_concepts?.name || "esta cuota"}
                          pendingVes={Number(b.balance) || 0}
                          currency={b.currency}
                          exoneration={exoneration}
                          isPending={revert.isPending}
                          readOnly
                          onClear={() => revert.mutate({ exoneration: exoneration!, balance: b })}
                        />
                      </TableCell>
                    </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Payment History */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Historial de Pagos</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Total ({currency})</TableHead><TableHead>Tasa BCV</TableHead><TableHead>Conceptos</TableHead><TableHead>Métodos</TableHead><TableHead>Estado</TableHead><TableHead className="w-32">Acciones</TableHead></TableRow></TableHeader>
                <TableBody>
                  {payments.map((p: any) => (
                    <TableRow key={p.id} className={p.status === "voided" ? "opacity-50" : ""}>
                      <TableCell>{formatDateOnly(p.payment_date)}</TableCell>
                      <TableCell className="font-medium">{formatAmount(inCurrency(p.total_amount_ves || 0, invoiceUsdRate(p).rate, currency), currency)}</TableCell>
                      <TableCell className="text-xs"><RateCell rate={invoiceUsdRate(p).rate} estimated={invoiceUsdRate(p).estimated} /></TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {(p.payment_items || []).map((item: any, i: number) => (
                            <Badge
                              key={i}
                              variant="outline"
                              className={`text-xs${Number(item.discount_amount_ves) > 0 ? " border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : ""}`}
                              title={Number(item.discount_amount_ves) > 0 ? `Descuento: ${item.discount_reason || ""}` : undefined}
                            >
                              {(item.payment_plan_concepts as any)?.payment_concepts?.name || "?"}
                              {Number(item.discount_amount_ves) > 0 && ` −${Number(item.discount_amount_ves).toLocaleString("es-VE", { minimumFractionDigits: 2 })}`}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {(p.payment_method_entries || []).map((m: any, i: number) => (
                            <Badge key={i} variant="secondary" className="text-xs">{methodLabel(m.method)} ({m.currency})</Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={p.status === "completed" ? "default" : "destructive"}>
                          {p.status === "completed" ? "Completado" : "Anulado"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => generateReceipt(p)} title="Descargar recibo PDF"><Download className="h-4 w-4" /></Button>
                          {p.status === "completed" && (
                            <Button size="icon" variant="ghost" onClick={() => { setVoidPaymentId(p.id); setVoidOpen(true); }} title="Anular pago"><Ban className="h-4 w-4 text-destructive" /></Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {payments.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Sin pagos registrados</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Void Dialog */}
          <Dialog open={voidOpen} onOpenChange={setVoidOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>Anular Pago</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Esta acción revertirá los saldos afectados. Ingrese el motivo de la anulación:</p>
                <div className="space-y-1"><Label>Motivo *</Label><Textarea value={voidReason} onChange={(e) => setVoidReason(e.target.value)} rows={3} /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setVoidOpen(false)}>Cancelar</Button>
                <Button variant="destructive" onClick={() => voidMut.mutate()} disabled={voidMut.isPending}>
                  {voidMut.isPending && <Loader2 className="animate-spin h-4 w-4 mr-1" />}Anular Pago
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </DashboardLayout>
  );
}

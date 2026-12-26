import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search, Download, Ban, Eye, Users } from "lucide-react";
import { downloadPaymentReceiptWithNotice } from "@/hooks/payments/paymentReceiptActions";
import { itemCoverageVes } from "@/lib/paymentItemDiscount";
import { conceptStatusLabel, conceptStatusVariant } from "@/lib/paymentStatus";
import { useConceptExonerations } from "@/hooks/payments/useConceptExonerations";
import { ExonerateConceptCell } from "@/components/payments/ExonerateConceptCell";
import { formatGradeLevel } from "@/lib/utils";
import { formatDateOnly } from "@/lib/dateUtils";
import { Pagination } from "@/components/ui/data-pagination";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useLastPageFallback } from "@/hooks/useLastPageFallback";
import { usePageForFilters } from "@/hooks/usePageForFilters";
import { REGISTRATION_PAGE_SIZE, useFamilyPaymentPage } from "@/hooks/payments/usePaymentRegistrationPages";
import type { FamilyPaymentRow } from "@/lib/paymentRegistrationRows";
import { useFamilyCredits } from "@/hooks/payments/useFamilyCredits";
import { sectionDisplayName } from "@/lib/gradeLevels";
import { RateCell } from "@/components/payments/RateCell";
import { useDisplayCurrency } from "@/hooks/payments/useDisplayCurrency";
import { useTodayRates } from "@/hooks/payments/useTodayRates";
import { formatAmount, formatNumber, inCurrency, invoiceUsdRate, ledgerRow, ledgerSummary, vesToUsd } from "@/lib/displayCurrency";

interface Props {
  schoolId: string;
  schoolYear: any;
}

const studentFullName = (student: any) => {
  const fd = student?.form_data as any;
  return [fd?.primer_nombre, fd?.segundo_nombre, fd?.primer_apellido, fd?.segundo_apellido].filter(Boolean).join(" ") || "Sin nombre";
};

export function FamilyLedgerView({ schoolId, schoolYear }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedFamily, setSelectedFamily] = useState<FamilyPaymentRow | null>(null);
  const selectedFamilyId = selectedFamily?.family.id ?? null;
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidPaymentId, setVoidPaymentId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");

  // Familias con estudiantes activos o suspendidos (inscritos o no), por página: la misma función de
  // Pago por familia. Egresados/culminados quedan excluidos junto con sus cuotas.
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [currentPage, setCurrentPage] = usePageForFilters(debouncedSearch);
  const { data: pageData, isLoading, isError, isPlaceholderData } = useFamilyPaymentPage(schoolId, schoolYear?.id, {
    search: debouncedSearch,
    page: currentPage,
  });
  const familyRows = pageData?.rows ?? [];
  const totalItems = pageData?.total ?? 0;
  useLastPageFallback(currentPage, setCurrentPage, isPlaceholderData ? undefined : pageData?.total, REGISTRATION_PAGE_SIZE);

  const familyChildren = useMemo(() => selectedFamily?.children ?? [], [selectedFamily]);
  const childIds = useMemo(() => familyChildren.map((c) => c.student?.id).filter(Boolean), [familyChildren]);

  const studentNameMap = useMemo(() => {
    const m: Record<string, string> = {};
    familyChildren.forEach((c) => { m[c.student?.id] = studentFullName(c.student); });
    return m;
  }, [familyChildren]);

  // Pagos: familiares + individuales históricos de los hijos
  const { data: payments = [] } = useQuery({
    queryKey: ["family-payments-ledger", selectedFamilyId, schoolId, schoolYear?.id],
    queryFn: async () => {
      const parts = [`family_id.eq.${selectedFamilyId}`];
      if (childIds.length > 0) parts.push(`student_id.in.(${childIds.join(",")})`);
      const { data, error } = (await supabase.from("payments")
        .select("*, payment_items(*, payment_plan_concepts(concept_id, payment_concepts(id, name, lineage_id))), payment_method_entries(*)")
        .or(parts.join(","))
        .eq("school_id", schoolId)
        .eq("school_year_id", schoolYear.id)
        .order("payment_date", { ascending: false })) as any;
      if (error) throw error;
      return (data || []) as any[];
    },
    enabled: !!selectedFamilyId && !!schoolYear?.id,
  });

  // Saldos de todos los hijos
  const { data: balances = [] } = useQuery({
    queryKey: ["family-balances-ledger", selectedFamilyId, schoolYear?.id],
    queryFn: async () => {
      const { data } = await supabase.from("student_concept_balances")
        .select("*, payment_plan_concepts(payment_concepts(name))")
        .in("student_id", childIds)
        .eq("school_year_id", schoolYear.id)
        .eq("school_id", schoolId);
      return data || [];
    },
    enabled: !!selectedFamilyId && childIds.length > 0 && !!schoolYear?.id,
  });

  const { data: schoolMethods = [] } = useQuery({
    queryKey: ["school-payment-methods-ledger", schoolId],
    queryFn: async () => {
      const { data } = await supabase.from("school_payment_methods").select("id, label").eq("school_id", schoolId);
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
    schoolYearId: schoolYear?.id,
    studentIds: childIds,
  });

  // In real dollars, or in Bs with what is owed at today's rate (switch of the page header). Lo
  // exonerado vive dentro de paid_amount (invariante del ledger), pero no es dinero cobrado.
  const [currency] = useDisplayCurrency(schoolId);
  const { rates: todayRates } = useTodayRates(schoolId);
  const summary = ledgerSummary(balances as any[], Object.values(exonerationByBalance) as any[], todayRates, currency);
  const totalCharges = summary.total;
  const totalDebt = summary.pending;
  const totalPaid = summary.paid;
  const { balance: creditBalanceVes } = useFamilyCredits(selectedFamilyId);
  // The family's credit is kept in Bs; in dollars, at today's rate.
  const creditBalance = currency === "USD" ? vesToUsd(creditBalanceVes, todayRates.USD) ?? 0 : creditBalanceVes;

  const balancesByStudent = useMemo(() => {
    const map: Record<string, any[]> = {};
    balances.forEach((b: any) => {
      if (!map[b.student_id]) map[b.student_id] = [];
      map[b.student_id].push(b);
    });
    return map;
  }, [balances]);

  // Anular pago: revierte el saldo del hijo correspondiente a cada item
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

      const payment = payments.find((p: any) => p.id === voidPaymentId);
      if (payment?.payment_items) {
        for (const item of payment.payment_items) {
          const balanceStudentId = item.student_id ?? payment.student_id;
          if (!balanceStudentId) continue;
          const bal = balances.find((b: any) => b.student_id === balanceStudentId && b.plan_concept_id === item.plan_concept_id);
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
      qc.invalidateQueries({ queryKey: ["family-payments-ledger"] });
      qc.invalidateQueries({ queryKey: ["family-balances-ledger"] });
      toast({ title: "Pago anulado" });
      setVoidOpen(false);
      setVoidReason("");
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
  // Recibo propio del sistema (distinto de la factura impresa sobre el formato de /formatos)
  const generateReceipt = (payment: any) => void downloadPaymentReceiptWithNotice(payment.id);

  if (!selectedFamilyId) {
    return (
      <>
        <div className="mb-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar familia o estudiante..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <Card>
          <CardContent className="p-0">
            {isLoading ? <div className="space-y-3 my-6">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
              <Table>
                <TableHeader><TableRow><TableHead>Familia</TableHead><TableHead>Estudiantes</TableHead><TableHead className="w-20"></TableHead></TableRow></TableHeader>
                <TableBody>
                  {familyRows.map((row) => (
                    <TableRow key={row.family.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedFamily(row)}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <Users className="h-4 w-4 text-primary" />
                          </div>
                          <span className="font-medium">{row.displayName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {row.children.map((c) => (
                            <Badge key={c.student.id} variant="outline" className="text-xs">
                              {studentFullName(c.student)} · {c.enrollment ? `${formatGradeLevel(c.enrollment.sections?.grade_level)}${c.enrollment.sections?.name ? ` - ${sectionDisplayName(c.enrollment.sections)}` : ""}` : "No inscrito"}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell><Button size="sm" variant="ghost"><Eye className="h-4 w-4" /></Button></TableCell>
                    </TableRow>
                  ))}
                  {familyRows.length === 0 && <TableRow><TableCell colSpan={3} className={`text-center py-8 ${isError ? "text-destructive" : "text-muted-foreground"}`}>{isError ? "No se pudo cargar la lista. Recargue la página." : "No se encontraron familias"}</TableCell></TableRow>}
                </TableBody>
              </Table>
            )}
            {totalItems > 0 && (
              <Pagination
                currentPage={currentPage}
                totalPages={Math.max(1, Math.ceil(totalItems / REGISTRATION_PAGE_SIZE))}
                onPageChange={setCurrentPage}
                totalItems={totalItems}
                itemsPerPage={REGISTRATION_PAGE_SIZE}
              />
            )}
          </CardContent>
        </Card>
      </>
    );
  }

  return (
    <>
      <Button variant="outline" size="sm" className="mb-4" onClick={() => setSelectedFamily(null)}>← Volver</Button>

      {/* Family summary */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Familia</p><p className="font-bold">{selectedFamily?.displayName}</p><p className="text-xs text-muted-foreground mt-1">{familyChildren.length} estudiante(s)</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Total Cargos</p><p className="font-bold">{formatAmount(totalCharges, currency)}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Total Pagado</p><p className="font-bold text-green-600">{formatAmount(totalPaid, currency)}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Saldo Pendiente</p><p className={`font-bold ${totalDebt > 0 ? "text-destructive" : "text-green-600"}`}>{formatAmount(totalDebt, currency)}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Saldo a Favor</p><p className={`font-bold ${creditBalance > 0.01 ? "text-blue-600" : ""}`}>{formatAmount(creditBalance, currency)}</p></CardContent></Card>
      </div>

      {/* Concept Balances grouped by child */}
      <Card className="mb-6">
        <CardHeader><CardTitle className="text-sm">Saldos por Concepto</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Concepto</TableHead><TableHead>Total ({currency})</TableHead><TableHead>Pagado ({currency})</TableHead><TableHead>Pendiente ({currency})</TableHead><TableHead>Estado</TableHead><TableHead>Exoneración</TableHead></TableRow></TableHeader>
            <TableBody>
              {familyChildren.map((c) => {
                const sid = c.student?.id;
                const childBalances = balancesByStudent[sid] || [];
                return [
                  <TableRow key={`header-${sid}`} className="bg-muted/40 hover:bg-muted/40">
                    <TableCell colSpan={6}>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{studentFullName(c.student)}</span>
                        <Badge variant="outline" className="text-xs">{c.enrollment ? `${formatGradeLevel(c.enrollment.sections?.grade_level)}${c.enrollment.sections?.name ? ` - ${sectionDisplayName(c.enrollment.sections)}` : ""}` : "No inscrito"}</Badge>
                      </div>
                    </TableCell>
                  </TableRow>,
                  ...(childBalances.length === 0 ? [
                    <TableRow key={`empty-${sid}`}>
                      <TableCell colSpan={6} className="text-xs text-muted-foreground py-2">Sin saldos registrados — verifique que tenga un plan de pago asignado.</TableCell>
                    </TableRow>,
                  ] : childBalances.map((b: any) => {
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
                  })),
                ];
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
            <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Tipo</TableHead><TableHead>Total ({currency})</TableHead><TableHead>Tasa BCV</TableHead><TableHead>Conceptos</TableHead><TableHead>Métodos</TableHead><TableHead>Estado</TableHead><TableHead className="w-32">Acciones</TableHead></TableRow></TableHeader>
            <TableBody>
              {payments.map((p: any) => (
                <TableRow key={p.id} className={p.status === "voided" ? "opacity-50" : ""}>
                  <TableCell>{formatDateOnly(p.payment_date)}</TableCell>
                  <TableCell>
                    {p.family_id ? (
                      <Badge variant="secondary" className="text-xs gap-1"><Users className="h-3 w-3" />Familiar</Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs">{studentNameMap[p.student_id] || "Estudiante"}</Badge>
                    )}
                  </TableCell>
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
                          {item.student_id && studentNameMap[item.student_id] ? ` · ${(studentNameMap[item.student_id] || "").split(" ")[0]}` : ""}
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
              {payments.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">Sin pagos registrados</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Void Dialog */}
      <Dialog open={voidOpen} onOpenChange={setVoidOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Anular Pago</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Esta acción revertirá los saldos afectados de cada estudiante. Ingrese el motivo de la anulación:</p>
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
  );
}

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, CreditCard, AlertTriangle, History, Users, Loader2 } from "lucide-react";
import { formatGradeLevel } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Pagination } from "@/components/ui/data-pagination";
import { FamilyPaymentFormModal, type FamilyChildRow } from "@/components/payments/FamilyPaymentFormModal";
import { FamilyPaymentHistoryModal } from "@/components/payments/FamilyPaymentHistoryModal";
import { sectionDisplayName } from "@/lib/gradeLevels";
import { useDisplayCurrency } from "@/hooks/payments/useDisplayCurrency";
import { formatAmount } from "@/lib/displayCurrency";
import { useFamilyPaymentPage, REGISTRATION_PAGE_SIZE } from "@/hooks/payments/usePaymentRegistrationPages";
import { pendingIn, type FamilyPaymentRow } from "@/lib/paymentRegistrationRows";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useLastPageFallback } from "@/hooks/useLastPageFallback";
import { usePageForFilters } from "@/hooks/usePageForFilters";

interface Props {
  schoolId: string;
  selectedYear: any;
}

type FamilyRow = FamilyPaymentRow;

const studentFullName = (student: any) => {
  const fd = student?.form_data as any;
  return [fd?.primer_nombre, fd?.segundo_nombre, fd?.primer_apellido, fd?.segundo_apellido].filter(Boolean).join(" ") || "Sin nombre";
};


export function FamilyPaymentRegistrationTab({ schoolId, selectedYear }: Props) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [paymentFamily, setPaymentFamily] = useState<FamilyRow | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [historyFamily, setHistoryFamily] = useState<FamilyRow | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Asignación de plan por estudiante
  const [planOpen, setPlanOpen] = useState(false);
  const [planChild, setPlanChild] = useState<FamilyChildRow | null>(null);
  const [planId, setPlanId] = useState("");

  // One page of 20 families from the database (get_family_payment_page): families with active or
  // suspended students, by surname, each with its children (enrollment, plan, pending), totals and
  // email. Before, the whole school was downloaded, plus the get-user-emails Edge Function.
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  // Back to page 1 in the same render when the search changes.
  const [currentPage, setCurrentPage] = usePageForFilters(debouncedSearch);
  const { data: pageData, isLoading, isError, isPlaceholderData } = useFamilyPaymentPage(schoolId, selectedYear?.id, {
    search: debouncedSearch,
    page: currentPage,
  });
  const paginated = pageData?.rows ?? [];
  const totalItems = pageData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / REGISTRATION_PAGE_SIZE));
  useLastPageFallback(currentPage, setCurrentPage, isPlaceholderData ? undefined : pageData?.total, REGISTRATION_PAGE_SIZE);
  const planChildPlan = planChild?.plan ?? null;

  // Amounts in real dollars or in Bs at today's rate (switch of the page header).
  const [currency] = useDisplayCurrency(schoolId);

  // Planes asignables: solo los del año elegido (cada año tiene sus propios planes y montos)
  const { data: availablePlans = [] } = useQuery({
    queryKey: ["available-plans", schoolId, selectedYear?.id],
    queryFn: async () => {
      const { data } = await supabase.from("payment_plans")
        .select("id, name, description")
        .eq("school_id", schoolId)
        .eq("school_year_id", selectedYear.id)
        .eq("is_active", true)
        .order("name");
      return data || [];
    },
    enabled: !!schoolId && !!selectedYear?.id,
  });

  const invalidatePlans = () => {
    qc.invalidateQueries({ queryKey: ["all-student-plans"] });
    qc.invalidateQueries({ queryKey: ["all-student-balances"] });
    qc.invalidateQueries({ queryKey: ["family-students-balances"] });
  };

  const assignPlanMut = useMutation({
    mutationFn: async () => {
      if (!planChild?.student?.id || !planId || !selectedYear?.id) throw new Error("Datos incompletos");
      const currentPlan = planChildPlan;
      if (currentPlan) {
        if (currentPlan.plan_id === planId) return;
        const { error } = await supabase
          .from("student_payment_plans")
          .update({ plan_id: planId, assigned_at: new Date().toISOString() })
          .eq("id", currentPlan.id);
        if (error) throw error;
        return;
      }
      const { error } = await supabase
        .from("student_payment_plans")
        .insert({
          student_id: planChild.student.id,
          plan_id: planId,
          school_id: schoolId,
          school_year_id: selectedYear.id,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      invalidatePlans();
      toast({ title: planChildPlan ? "Plan actualizado exitosamente" : "Plan asignado exitosamente" });
      setPlanOpen(false);
      setPlanId("");
      setPlanChild(null);
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const removePlanMut = useMutation({
    mutationFn: async () => {
      const currentPlan = planChildPlan;
      if (!currentPlan) return;
      const { error } = await supabase
        .from("student_payment_plans")
        .delete()
        .eq("id", currentPlan.id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidatePlans();
      toast({ title: "Plan retirado", description: "Los pagos registrados se conservaron en el historial." });
      setPlanOpen(false);
      setPlanId("");
      setPlanChild(null);
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const openPlanDialog = (child: FamilyChildRow) => {
    setPlanChild(child);
    setPlanId(child.plan?.plan_id || "");
    setPlanOpen(true);
  };

  const familyName = (row: FamilyRow | null) => row?.displayName ?? "";

  return (
    <>
      {/* Search */}
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por apellidos de familia, estudiante o cédula..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {/* Families Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 py-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Familia</TableHead>
                  <TableHead>Estudiantes</TableHead>
                  <TableHead>Saldo Pendiente</TableHead>
                  <TableHead className="w-48">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((row) => (
                  <TableRow key={row.family.id}>
                    <TableCell className="align-top">
                      <div className="flex items-start gap-2">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                          <Users className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium leading-tight">{familyName(row)}</p>
                          <p className="text-xs text-muted-foreground">{row.email || "—"}</p>
                          {row.family.is_suspended && <Badge variant="destructive" className="text-[10px] mt-1">Familia suspendida</Badge>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="align-top">
                      <div className="flex flex-col gap-1.5">
                        {row.children.map((c) => (
                          <div key={c.student.id} className="flex flex-wrap items-center gap-1.5 text-sm">
                            <span className="font-medium">{studentFullName(c.student)}</span>
                            {c.enrollment ? (
                              <Badge variant="outline" className="text-[10px]">
                                {formatGradeLevel(c.enrollment?.sections?.grade_level)}{c.enrollment?.sections?.name ? ` - ${sectionDisplayName(c.enrollment.sections)}` : ""}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">No inscrito</Badge>
                            )}
                            <Badge variant={c.student?.status === "active" ? "secondary" : "destructive"} className="text-[10px]">
                              {c.student?.status === "active" ? "Activo" : c.student?.status === "suspended" ? "Suspendido" : c.student?.status || "—"}
                            </Badge>
                            {c.plan ? (
                              <Badge
                                variant="outline"
                                className="text-[10px] cursor-pointer hover:bg-muted"
                                title="Cambiar plan de pago"
                                onClick={() => openPlanDialog(c)}
                              >
                                {c.plan?.payment_plans?.name || "Plan"}
                              </Badge>
                            ) : (
                              <Badge
                                variant="destructive"
                                className="text-[10px] cursor-pointer hover:opacity-80"
                                title="Asignar plan de pago"
                                onClick={() => openPlanDialog(c)}
                              >
                                Sin plan
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="align-top">
                      {pendingIn(row, currency) > 0 ? (
                        <span className="text-destructive font-medium flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />{formatAmount(pendingIn(row, currency), currency)}
                        </span>
                      ) : (
                        <span className="text-green-600 font-medium">Al día</span>
                      )}
                    </TableCell>
                    <TableCell className="align-top">
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          onClick={() => { setPaymentFamily(row); setPaymentOpen(true); }}
                          disabled={!row.hasAnyPlan}
                          title={row.hasAnyPlan ? "Registrar pago familiar" : "Ningún estudiante de esta familia tiene plan de pago asignado"}
                        >
                          <CreditCard className="h-3 w-3 mr-1" />Pago
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Historial de pagos de la familia"
                          onClick={() => { setHistoryFamily(row); setHistoryOpen(true); }}
                        >
                          <History className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {totalItems === 0 && (
                  <TableRow><TableCell colSpan={4} className={`text-center py-8 ${isError ? "text-destructive" : "text-muted-foreground"}`}>{isError ? "No se pudo cargar la lista. Recargue la página." : "No se encontraron familias con estudiantes activos"}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          )}
          {totalItems > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={totalItems}
              itemsPerPage={REGISTRATION_PAGE_SIZE}
            />
          )}
        </CardContent>
      </Card>

      {/* Family Payment Modal */}
      {paymentFamily && selectedYear && (
        <FamilyPaymentFormModal
          open={paymentOpen}
          onOpenChange={setPaymentOpen}
          family={{ ...paymentFamily.family, email: paymentFamily.email }}
          familyStudents={paymentFamily.children}
          schoolId={schoolId}
          schoolYearId={selectedYear.id}
        />
      )}

      {/* Family Payment History Modal */}
      {historyFamily && selectedYear && (
        <FamilyPaymentHistoryModal
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          familyId={historyFamily.family.id}
          familyName={familyName(historyFamily)}
          studentIds={historyFamily.children.map((c) => c.student.id)}
          studentNames={Object.fromEntries(historyFamily.children.map((c) => [c.student.id, studentFullName(c.student)]))}
          schoolId={schoolId}
          schoolYearId={selectedYear.id}
        />
      )}

      {/* Assign Plan Dialog */}
      <Dialog open={planOpen} onOpenChange={(v) => { if (!v) { setPlanOpen(false); setPlanId(""); setPlanChild(null); } else setPlanOpen(v); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{planChildPlan ? "Cambiar Plan de Pago" : "Asignar Plan de Pago"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm">
              <span className="text-muted-foreground">Estudiante: </span>
              <span className="font-medium">{planChild ? studentFullName(planChild.student) : ""}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              Seleccione el plan de pago para este estudiante. Si cambia o retira el plan, los pagos ya registrados se conservarán en el historial.
            </p>
            {planChildPlan && (
              <div className="rounded-md border bg-muted/40 p-3 text-sm">
                <span className="text-muted-foreground">Plan actual: </span>
                <span className="font-medium">{planChildPlan?.payment_plans?.name || "—"}</span>
              </div>
            )}
            <div className="space-y-2">
              <Label>Plan de Pago *</Label>
              <Select value={planId} onValueChange={setPlanId}>
                <SelectTrigger><SelectValue placeholder="Seleccione un plan" /></SelectTrigger>
                <SelectContent>
                  {availablePlans.map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                      {p.description ? ` — ${p.description}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            {planChildPlan && (
              <Button
                variant="destructive"
                onClick={() => removePlanMut.mutate()}
                disabled={removePlanMut.isPending || assignPlanMut.isPending}
              >
                {removePlanMut.isPending && <Loader2 className="animate-spin h-4 w-4 mr-1" />}
                Dejar sin plan
              </Button>
            )}
            <Button variant="outline" onClick={() => setPlanOpen(false)}>Cancelar</Button>
            <Button onClick={() => assignPlanMut.mutate()} disabled={!planId || assignPlanMut.isPending}>
              {assignPlanMut.isPending && <Loader2 className="animate-spin h-4 w-4 mr-1" />}
              {planChildPlan ? "Guardar cambio" : "Asignar Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

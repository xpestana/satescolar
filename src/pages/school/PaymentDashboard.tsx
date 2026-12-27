import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardSkeleton } from "@/components/ui/loading-skeletons";
import { useSchoolId } from "@/hooks/useSchoolId";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, DollarSign, TrendingUp, AlertTriangle, Users, CreditCard, Tag, BadgeCheck } from "lucide-react";
import { formatDateOnly, todayCaracasIso, caracasDateFromTimestamp } from "@/lib/dateUtils";
import { useBillingMode } from "@/hooks/useBillingMode";
import { CurrencySwitch } from "@/components/payments/CurrencySwitch";
import { RateCell } from "@/components/payments/RateCell";
import { useDisplayCurrency } from "@/hooks/payments/useDisplayCurrency";
import { useTodayRates } from "@/hooks/payments/useTodayRates";
import { exonerationIn, formatAmount, invoiceUsdRate, sumKnown, vesToUsd } from "@/lib/displayCurrency";
import { callRpc } from "@/lib/rpc";

/** What get_payment_dashboard_totals returns (both currencies, so switching does not refetch). */
interface BalanceTotals {
  debt_ves: number;
  debt_usd: number;
  paid_ves: number;
  paid_usd: number;
  delinquent_students: number;
  delinquent_families: number;
}

export default function PaymentDashboard() {
  const { schoolId, isLoading: schoolLoading } = useSchoolId();
  const { billingMode } = useBillingMode(schoolId);
  // USD at the rate of each payment's day, or Bs; what is owed in real dollars or Bs of today.
  const [currency] = useDisplayCurrency(schoolId);
  const { rates: todayRates, isLoading: ratesLoading } = useTodayRates(schoolId);
  const inUsd = currency === "USD";

  const { data: activeYear } = useQuery({
    queryKey: ["active-school-year", schoolId],
    queryFn: async () => {
      const { data } = await supabase.from("school_years").select("*").eq("school_id", schoolId!).eq("is_active", true).maybeSingle();
      return data;
    },
    enabled: !!schoolId,
  });

  // School payment methods (para resolver UUID → label en el resumen)
  const { data: schoolMethods = [] } = useQuery({
    queryKey: ["school-payment-methods", schoolId, "summary"],
    queryFn: async () => {
      const { data } = await supabase.from("school_payment_methods").select("id, label, method_type").eq("school_id", schoolId!).eq("is_active", true);
      return data || [];
    },
    enabled: !!schoolId,
  });

  // Recent payments (solo para la tabla "Últimos Pagos", limitada a 15)
  const { data: recentPayments = [], isLoading } = useQuery({
    queryKey: ["recent-payments", schoolId, activeYear?.id],
    queryFn: async () => {
      const { data } = (await supabase.from("payments")
        .select("*, students(form_data, document_id), families(father_last_name, mother_last_name), payment_items(student_id, students(form_data)), payment_method_entries(method, currency, amount_ves)")
        .eq("school_id", schoolId!)
        .eq("school_year_id", activeYear!.id)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(15)) as any;
      return (data || []) as any[];
    },
    enabled: !!schoolId && !!activeYear?.id,
  });

  // Todos los pagos completados del año (sin límite) para las tarjetas de totales — el listado
  // de "Últimos Pagos" está limitado a 15, pero los totales de Hoy/Mes deben contar TODOS los pagos.
  const { data: allCompletedPayments = [] } = useQuery({
    queryKey: ["all-completed-payments-stats", schoolId, activeYear?.id],
    queryFn: async () => {
      return fetchAllRows((from, to) => supabase.from("payments")
        .select("payment_date, created_at, total_amount_ves, concept_rates, usd_rate_estimated, payment_method_entries(method, amount_ves), payment_items(discount_amount_ves, discount_original_amount)")
        .eq("school_id", schoolId!)
        .eq("school_year_id", activeYear!.id)
        .eq("status", "completed")
        .order("id")
        .range(from, to));
    },
    enabled: !!schoolId && !!activeYear?.id,
  });

  // Cuotas exoneradas vigentes del año (no revertidas)
  const { data: exonerationRows = [] } = useQuery({
    queryKey: ["all-exonerations-dashboard", schoolId, activeYear?.id],
    queryFn: async () => {
      return fetchAllRows((from, to) => supabase.from("concept_exonerations")
        .select("amount_ves, original_amount, currency, student_id, reason, created_at")
        .eq("school_id", schoolId!)
        .eq("school_year_id", activeYear!.id)
        .is("reverted_at", null)
        .order("id")
        .range(from, to));
    },
    enabled: !!schoolId && !!activeYear?.id,
  });

  // Family credits ("saldo a favor") total available for the school
  const { data: creditRows = [] } = useQuery({
    queryKey: ["all-family-credits-dashboard", schoolId],
    queryFn: async () => {
      return fetchAllRows((from, to) => supabase.from("family_credits")
        .select("entry_type, amount_ves, source_payment_id, applied_payment_id")
        .eq("school_id", schoolId!)
        .order("id")
        .range(from, to));
    },
    enabled: !!schoolId,
  });

  // Map payment_id -> credit generated / credit used, to flag it in "Últimos Pagos"
  const creditByPayment = useMemo(() => {
    const map: Record<string, { generated: number; used: number }> = {};
    (creditRows as any[]).forEach((c) => {
      if (c.entry_type === "credit" && c.source_payment_id) {
        map[c.source_payment_id] = map[c.source_payment_id] || { generated: 0, used: 0 };
        map[c.source_payment_id].generated += c.amount_ves;
      }
      if (c.entry_type === "debit" && c.applied_payment_id) {
        map[c.applied_payment_id] = map[c.applied_payment_id] || { generated: 0, used: 0 };
        map[c.applied_payment_id].used += c.amount_ves;
      }
    });
    return map;
  }, [creditRows]);

  // Debt, covered and delinquents of the year, added up in the database (get_payment_dashboard_totals,
  // same per-fee math as displayCurrency.ts). Downloading every fee passed the 1,000-row limit and
  // left the cards short (docs/RENDIMIENTO.md, H3).
  const { data: balanceTotals } = useQuery({
    queryKey: ["all-balances-dashboard", schoolId, activeYear?.id, "totals", todayRates.USD ?? null, todayRates.EUR ?? null],
    queryFn: async () => {
      const { data, error } = await callRpc<BalanceTotals>("get_payment_dashboard_totals", {
        _school_id: schoolId,
        _school_year_id: activeYear!.id,
        _usd_rate: todayRates.USD ?? null,
        _eur_rate: todayRates.EUR ?? null,
      });
      if (error) throw error;
      return data;
    },
    enabled: !!schoolId && !!activeYear?.id && !ratesLoading,
  });

  const today = todayCaracasIso();
  const monthStart = `${today.slice(0, 7)}-01`;

  // "Hoy": pagos cuya FECHA DE TRANSFERENCIA (payment_date) es hoy — puede quedar en 0 si el
  // colegio registra hoy pagos con fecha atrasada. "Registrados hoy": pagos creados en el sistema
  // hoy (created_at), sin importar la fecha de la transferencia.
  // A payment in the chosen currency: its bolívares, or dollars at the rate of its day.
  const shownPayment = (p: any) => (inUsd ? vesToUsd(p.total_amount_ves || 0, invoiceUsdRate(p).rate) : p.total_amount_ves || 0);
  const sumPayments = (rows: any[]) => sumKnown(rows.map(shownPayment));
  const todayPayments = allCompletedPayments.filter((p: any) => p.payment_date === today);
  const todaySum = sumPayments(todayPayments);
  const totalToday = todaySum.total;
  const registeredTodayPayments = allCompletedPayments.filter((p: any) => caracasDateFromTimestamp(p.created_at) === today);
  const totalRegisteredToday = sumPayments(registeredTodayPayments).total;
  const monthSum = sumPayments(allCompletedPayments.filter((p: any) => p.payment_date >= monthStart));
  const totalMonth = monthSum.total;
  const withoutRate = inUsd ? sumPayments(allCompletedPayments).missing : 0;
  // Deuda: en dólares reales, o en Bs a la tasa de hoy.
  const totalDebt = Number(inUsd ? balanceTotals?.debt_usd : balanceTotals?.debt_ves) || 0;
  // Descuentos ad-hoc otorgados en el año: cubren cuota pero no entran en caja, así que se
  // restan de lo recaudado (paid_amount los incluye para no romper paid + balance = total).
  const totalDiscounts = allCompletedPayments.reduce((s: number, p: any) => {
    const rate = invoiceUsdRate(p).rate;
    return s + (p.payment_items || []).reduce((a: number, it: any) => {
      const ves = Number(it.discount_amount_ves) || 0;
      if (!inUsd) return a + ves;
      if (it.discount_original_amount != null && ves > 0) return a + (Number(it.discount_original_amount) || 0);
      return a + (vesToUsd(ves, rate) ?? 0);
    }, 0);
  }, 0);
  // Cuotas exoneradas: mismo tratamiento, tampoco son dinero cobrado
  const totalExonerations = exonerationRows.reduce((s: number, e: any) => s + exonerationIn(e, todayRates, currency), 0);
  const totalCoveredByBalances = Number(inUsd ? balanceTotals?.paid_usd : balanceTotals?.paid_ves) || 0;
  const totalCollected = Math.max(0, totalCoveredByBalances - totalDiscounts - totalExonerations);
  const delinquentStudents = balanceTotals?.delinquent_students ?? 0;
  // En modo familia se cuenta una vez por familia (fallback al estudiante si no tiene familia)
  const delinquentFamilies = balanceTotals?.delinquent_families ?? 0;
  const delinquentCount = billingMode === "family" ? delinquentFamilies : delinquentStudents;
  // Los créditos se guardan en Bs; en dólares, a la tasa de hoy.
  const creditsVes = creditRows.reduce((s: number, c: any) => s + (c.entry_type === "credit" ? c.amount_ves : -c.amount_ves), 0);
  const totalFamilyCredits = inUsd ? vesToUsd(creditsVes, todayRates.USD) ?? 0 : creditsVes;

  // Today methods breakdown — resuelve UUID de school_payment_method a su label
  const methodLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    (schoolMethods as any[]).forEach((sm) => { map[sm.id] = sm.label; });
    return map;
  }, [schoolMethods]);

  const todayByMethod = useMemo(() => {
    const map: Record<string, number> = {};
    todayPayments.forEach((p: any) => {
      (p.payment_method_entries || []).forEach((m: any) => {
        const label = methodLabelMap[m.method] || m.method;
        const amount = inUsd ? vesToUsd(m.amount_ves || 0, invoiceUsdRate(p).rate) ?? 0 : m.amount_ves || 0;
        map[label] = (map[label] || 0) + amount;
      });
    });
    return Object.entries(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayPayments, methodLabelMap, inUsd]);

  if (schoolLoading || !schoolId) return <DashboardLayout><DashboardSkeleton /></DashboardLayout>;

  return (
    <DashboardLayout>
      <PageHeader
        title="Dashboard de Pagos"
        breadcrumbs={[{ label: "Pagos" }, { label: "Dashboard de Pagos" }]}
        actions={<CurrencySwitch schoolId={schoolId} variant="header" />}
      />
      {inUsd && (
        <p className="-mt-3 mb-4 text-xs text-muted-foreground">
          Lo cobrado se pasa a dólares con la tasa BCV del día de cada pago; la deuda va en sus dólares reales.
          {withoutRate > 0 && ` ${withoutRate} pago(s) antiguo(s) sin tasa no se cuentan.`}
        </p>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center"><DollarSign className="h-5 w-5 text-green-600" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Hoy (fecha de pago)</p>
              <p className="text-lg font-bold">{formatAmount(totalToday, currency)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-500/10 flex items-center justify-center"><DollarSign className="h-5 w-5 text-emerald-600" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Registrados hoy</p>
              <p className="text-lg font-bold">{formatAmount(totalRegisteredToday, currency)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center"><TrendingUp className="h-5 w-5 text-blue-600" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Este mes</p>
              <p className="text-lg font-bold">{formatAmount(totalMonth, currency)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center"><CreditCard className="h-5 w-5 text-primary" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Total recaudado</p>
              <p className="text-lg font-bold">{formatAmount(totalCollected, currency)}</p>
              {(totalDiscounts + totalExonerations) > 0.01 && (
                <p className="text-[10px] text-muted-foreground">
                  sin contar {formatAmount(totalDiscounts + totalExonerations, currency)} en descuentos y exoneraciones
                </p>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-destructive/10 flex items-center justify-center"><AlertTriangle className="h-5 w-5 text-destructive" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Deuda total</p>
              <p className="text-lg font-bold text-destructive">{formatAmount(totalDebt, currency)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-yellow-500/10 flex items-center justify-center"><Users className="h-5 w-5 text-yellow-600" /></div>
            <div>
              <p className="text-xs text-muted-foreground">{billingMode === "family" ? "Familias morosas" : "Morosos"}</p>
              <p className="text-lg font-bold">{delinquentCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center"><Tag className="h-5 w-5 text-blue-600" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Créditos disponibles</p>
              <p className="text-lg font-bold">{formatAmount(totalFamilyCredits, currency)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-500/10 flex items-center justify-center"><Tag className="h-5 w-5 text-emerald-600" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Descuentos otorgados</p>
              <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400">{formatAmount(totalDiscounts, currency)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-purple-500/10 flex items-center justify-center"><BadgeCheck className="h-5 w-5 text-purple-600" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Cuotas exoneradas</p>
              <p className="text-lg font-bold text-purple-700 dark:text-purple-400">{formatAmount(totalExonerations, currency)}</p>
              {exonerationRows.length > 0 && (
                <p className="text-[10px] text-muted-foreground">{exonerationRows.length} cuota(s)</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today by method */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Resumen del Día por Método</CardTitle></CardHeader>
          <CardContent>
            {todayByMethod.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No hay pagos registrados hoy</p>
            ) : (
              <div className="space-y-2">
                {todayByMethod.map(([method, amount]) => (
                  <div key={method} className="flex justify-between items-center">
                    <Badge variant="outline" className="capitalize">{method.replace("_", " ")}</Badge>
                    <span className="font-mono font-medium">{formatAmount(amount, currency)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent payments */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Últimos Pagos</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
              <Table>
                <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>{billingMode === "family" ? "Estudiante / Familia" : "Estudiante"}</TableHead><TableHead>N° Factura</TableHead><TableHead>N° Control</TableHead><TableHead>Monto ({currency})</TableHead></TableRow></TableHeader>
                <TableBody>
                  {recentPayments.slice(0, 10).map((p: any) => {
                    const buildName = (fd: any) => [fd?.primer_nombre, fd?.primer_apellido].filter(Boolean).join(" ");
                    // Student(s): direct student_id (student mode) or via payment_items (family mode)
                    const directForm = p.students?.form_data as any;
                    const itemForms = ((p.payment_items || []) as any[]).map((it) => it.students?.form_data).filter(Boolean);
                    const forms = directForm ? [directForm] : itemForms;
                    const studentNames = Array.from(new Set(forms.map(buildName).filter(Boolean)));
                    // Titular/familia: nombre de la familia si existe, si no el nombre de la factura
                    const familyName = [p.families?.father_last_name, p.families?.mother_last_name].filter(Boolean).join(" ");
                    const titular = familyName ? `Flia. ${familyName}` : (p.invoice_name || "");
                    const primary = studentNames.length ? studentNames.join(", ") : (titular || "—");
                    const secondary = studentNames.length && titular ? titular : "";
                    return (
                      <TableRow key={p.id}>
                        <TableCell className="text-xs">{formatDateOnly(p.payment_date)}</TableCell>
                        <TableCell className="text-sm">
                          <div className="font-medium leading-tight">{primary}</div>
                          {secondary && <div className="text-xs text-muted-foreground leading-tight">{secondary}</div>}
                        </TableCell>
                        <TableCell className="text-xs font-mono">{p.invoice_number || "—"}</TableCell>
                        <TableCell className="text-xs font-mono">{p.control_number || "—"}</TableCell>
                        <TableCell className="font-medium text-sm">
                          {formatAmount(shownPayment(p), currency)}
                          <div className="text-[10px] font-normal text-muted-foreground">
                            Tasa <RateCell rate={invoiceUsdRate(p).rate} estimated={invoiceUsdRate(p).estimated} className="" />
                          </div>
                          {creditByPayment[p.id]?.generated > 0.01 && (
                            <div className="text-[10px] font-normal text-blue-600 flex items-center gap-1"><Tag className="h-2.5 w-2.5" />+{formatAmount(inUsd ? vesToUsd(creditByPayment[p.id].generated, invoiceUsdRate(p).rate) : creditByPayment[p.id].generated, currency)} a favor</div>
                          )}
                          {creditByPayment[p.id]?.used > 0.01 && (
                            <div className="text-[10px] font-normal text-muted-foreground flex items-center gap-1"><Tag className="h-2.5 w-2.5" />-{formatAmount(inUsd ? vesToUsd(creditByPayment[p.id].used, invoiceUsdRate(p).rate) : creditByPayment[p.id].used, currency)} de crédito</div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

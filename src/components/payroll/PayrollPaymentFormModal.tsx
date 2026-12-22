import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus, Trash2, AlertTriangle, Info, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { usePayrollConcepts } from "@/hooks/payroll/usePayrollConcepts";
import { usePayrollMethods } from "@/hooks/payroll/usePayrollMethods";
import { usePayrollUsdRate } from "@/hooks/payroll/usePayrollUsdRate";
import { usePayrollPayments } from "@/hooks/payroll/usePayrollPayments";
import { usePayrollTaxConfig } from "@/hooks/payroll/usePayrollTaxConfig";
import { usePayrollAriRates } from "@/hooks/payroll/usePayrollAriRates";
import { usePayrollPeriods } from "@/hooks/payroll/usePayrollPeriods";
import { usePayrollContributionConfig } from "@/hooks/payroll/usePayrollContributionConfig";
import { usePayrollMonthPayments } from "@/hooks/payroll/usePayrollMonthPayments";
import { lineFlags, splitMonthPayments } from "@/lib/payroll/contributions/monthBase";
import { usePayrollBeneficiaryConcepts } from "@/hooks/payroll/usePayrollBeneficiaryConcepts";
import { usePayrollSettings } from "@/hooks/payroll/usePayrollSettings";
import { defaultConceptLines, sharedCurrency } from "@/lib/payroll/defaultConcepts";
import { lineAmounts, prefillAmount, toggleLineCurrency } from "@/lib/payroll/lineAmounts";
import { deductionsExceedEarnings } from "@/lib/payroll/calculateNet";
import { formatMoney } from "@/lib/payroll/buildPayrollReceiptData";
import { METHOD_LABELS, type ConceptKind, type PayrollCategory, type PayrollCurrency } from "@/lib/payroll/types";
import { buildSalaryPaymentDraft, type MonthBaseSummary } from "@/lib/payroll/withholdings/buildPaymentDraft";
import { todayCaracasIso } from "@/lib/dateUtils";
import { MethodDetails } from "@/components/payroll/MethodDetails";
import { usePayrollPaymentForEdit } from "@/hooks/payroll/usePayrollPaymentForEdit";
import { PaidEditFields } from "@/components/payroll/PaidEditFields";
import { linesFromPayment, paidEditProblem } from "@/lib/payroll/paymentEditForm";

interface PayrollPaymentFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolId: string;
  periodId: string;
  beneficiary: { id: string; full_name: string; monthly_hours?: number | null; category?: PayrollCategory };
  /** Opens this payment to edit it instead of registering a new one. */
  editPaymentId?: string | null;
}

interface EditableLine {
  key: string;
  concept_id: string | null;
  description: string;
  concept_kind: ConceptKind;
  amount: string;
  /** Typed in bolívares inside a payment in dollars: keeps its exact bolívares. */
  inVes: boolean;
  /** How the line prints on the receipt; copied from the concept and editable for this payment. */
  receipt_text: string;
  showReceiptText?: boolean;
}

let lineCounter = 0;
const newLine = (): EditableLine => ({
  key: `l${lineCounter++}`,
  concept_id: null,
  description: "",
  concept_kind: "earning",
  amount: "",
  inVes: false,
  receipt_text: "",
});

export function PayrollPaymentFormModal({
  open,
  onOpenChange,
  schoolId,
  periodId,
  beneficiary,
  editPaymentId,
}: PayrollPaymentFormModalProps) {
  const { toast } = useToast();
  const isEdit = !!editPaymentId;
  const editQuery = usePayrollPaymentForEdit(open ? editPaymentId : null);
  const editing = editQuery.data;
  const isPaidEdit = editing?.status === "paid";
  const today = todayCaracasIso();
  const [payReference, setPayReference] = useState("");
  const [payDate, setPayDate] = useState(today);
  // A paid payment is calculated with the percentages in force on its payment date.
  const draftDate = isPaidEdit && payDate ? payDate : today;
  const { concepts, isLoading: conceptsLoading } = usePayrollConcepts(schoolId);
  const { own, isFetched: ownFetched } = usePayrollBeneficiaryConcepts(schoolId, beneficiary.id);
  const { methods } = usePayrollMethods(schoolId, beneficiary.id);
  const { data: usdRate = 0 } = usePayrollUsdRate(schoolId);
  const { registerPayment, editPayment } = usePayrollPayments(schoolId);
  const { islrEnabled, vatEnabled, parameters } = usePayrollTaxConfig(schoolId);
  const { ratesByBeneficiary } = usePayrollAriRates(schoolId);
  const { periods } = usePayrollPeriods(schoolId);
  const { enabled: contributionsEnabled, parameters: contributionParameters } = usePayrollContributionConfig(schoolId);
  const { rounding, isFetched: settingsFetched } = usePayrollSettings(schoolId);
  const period = periods.find((p) => p.id === periodId);
  const applyDeductions = period?.apply_deductions ?? true;
  const monthQuery = usePayrollMonthPayments(beneficiary.id, period?.end_date, open, editPaymentId);
  const month = useMemo(
    () => splitMonthPayments(monthQuery.data ?? [], period?.end_date ?? "", concepts),
    [monthQuery.data, period?.end_date, concepts]
  );

  const [currency, setCurrency] = useState<PayrollCurrency>("VES");
  const [exchangeRate, setExchangeRate] = useState("1");
  const [methodId, setMethodId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [unpaidHours, setUnpaidHours] = useState("");
  const [lines, setLines] = useState<EditableLine[]>([newLine()]);
  const [prefilledCount, setPrefilledCount] = useState(0);
  const prefilled = useRef(false);
  const loadedEdit = useRef<string | null>(null);

  const selectedMethod = methods.find((m) => m.id === methodId);

  useEffect(() => {
    if (!open) return;
    setCurrency("VES");
    setExchangeRate("1");
    setMethodId("");
    setNotes("");
    setUnpaidHours("");
    setLines([newLine()]);
    setPrefilledCount(0);
    setPayReference("");
    setPayDate(todayCaracasIso());
    // An edit opens with what was saved, never with the worker's usual concepts.
    prefilled.current = isEdit;
    loadedEdit.current = null;
  }, [open, isEdit]);

  // Fill the form with the saved payment, once.
  useEffect(() => {
    if (!open || !editing || loadedEdit.current === editing.id) return;
    loadedEdit.current = editing.id;
    const form = linesFromPayment(editing);
    setCurrency(editing.currency);
    setExchangeRate(String(editing.exchange_rate || (editing.currency === "VES" ? 1 : 0)));
    setMethodId(editing.payment_method_id ?? "");
    setNotes(editing.notes ?? "");
    setUnpaidHours(form.unpaidHours);
    setLines(form.lines.length > 0 ? form.lines.map((l) => ({ ...newLine(), ...l })) : [newLine()]);
    setPayReference(editing.payment_reference ?? "");
    setPayDate(editing.payment_date ?? todayCaracasIso());
  }, [open, editing]);

  // Once its data is loaded, fill in the concepts this worker usually gets, in the currency they
  // share (so a salary in dollars opens the payment in dollars).
  useEffect(() => {
    if (!open || prefilled.current || conceptsLoading || !ownFetched || !settingsFetched) return;
    prefilled.current = true;
    const defaults = defaultConceptLines(concepts, beneficiary.category ?? "other", own);
    if (defaults.length === 0) return;
    const paymentCurrency = sharedCurrency(defaults) ?? "VES";
    changeCurrency(paymentCurrency);
    setLines(
      defaults.map(({ concept, amount }) => {
        const typed = prefillAmount(amount, concept.currency, paymentCurrency, usdRate, rounding);
        return {
          ...newLine(),
          concept_id: concept.id,
          description: concept.name,
          concept_kind: concept.concept_kind,
          amount: typed?.amount ? String(typed.amount) : "",
          inVes: typed?.inVes ?? false,
          receipt_text: concept.receipt_text ?? "",
        };
      })
    );
    setPrefilledCount(defaults.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, conceptsLoading, ownFetched, settingsFetched, concepts, own, beneficiary.category, usdRate, rounding]);

  // When switching to USD, prefill the current rate.
  function changeCurrency(next: PayrollCurrency) {
    setCurrency(next);
    // In bolívares every line already is in bolívares.
    if (next === "VES") setLines((prev) => prev.map((l) => (l.inVes ? { ...l, inVes: false } : l)));
    setExchangeRate(next === "USD" ? (usdRate > 0 ? String(usdRate) : "0") : "1");
  }
  // The dollar rate may arrive after USD was picked.
  useEffect(() => {
    if (currency === "USD" && exchangeRate === "0" && usdRate > 0) setExchangeRate(String(usdRate));
  }, [currency, exchangeRate, usdRate]);

  const rate = Number(exchangeRate) || 0;

  // Typed lines + the automatic AR-I and contribution lines. In a discounting period they cover
  // the whole month, adding the worker's earlier payments of the month.
  const draft = useMemo(
    () =>
      buildSalaryPaymentDraft({
        vatEnabled,
        islrEnabled,
        date: draftDate,
        parameters,
        currency,
        exchangeRate: rate,
        ariRates: ratesByBeneficiary[beneficiary.id] ?? [],
        applyDeductions,
        monthDate: period?.end_date,
        priorPayments: month.prior,
        contributionsEnabled,
        contributionParameters,
        unpaidHours: Number(unpaidHours) || 0,
        monthlyHours: beneficiary.monthly_hours ?? null,
        paymentsPerMonth: period?.period_type === "biweekly" ? 2 : 1,
        rounding,
        lines: lines
          .filter((l) => l.amount !== "" && Number(l.amount) > 0)
          .map((l) => ({
            concept_id: l.concept_id,
            description: l.description,
            concept_kind: l.concept_kind,
            ...lineAmounts({ amount: Number(l.amount), inVes: l.inVes }, currency, rate, rounding),
            receipt_text: l.receipt_text.trim() || null,
            ...lineFlags(l.concept_id, concepts),
          })),
      }),
    [
      lines, concepts, vatEnabled, islrEnabled, parameters, currency, rate, ratesByBeneficiary, beneficiary.id,
      applyDeductions, period?.end_date, month.prior, contributionsEnabled, contributionParameters,
      unpaidHours, beneficiary.monthly_hours, period?.period_type, draftDate, rounding,
    ]
  );

  const items = draft.items;
  const totals = draft.totals;
  const netVes = totals.netVes;
  const invalidDeductions = deductionsExceedEarnings(items);
  const automaticLines = items.filter((i) => i.withholding_key || i.contribution_key || i.unpaid_hours);
  const monthLoading = !period || monthQuery.isLoading;

  const updateLine = (key: string, patch: Partial<EditableLine>) =>
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const onPickConcept = (key: string, conceptId: string) => {
    const c = concepts.find((x) => x.id === conceptId);
    if (!c) return;
    // A concept in dollars in a payment in bolívares is converted at the school's current rate (the
    // rate field is 1); one in bolívares in a payment in dollars stays in bolívares, exact.
    const typed = prefillAmount(c.default_amount || 0, c.currency, currency, currency === "USD" ? rate : usdRate, rounding);
    updateLine(key, {
      concept_id: c.id,
      description: c.name,
      concept_kind: c.concept_kind,
      amount: typed?.amount ? String(typed.amount) : "",
      inVes: typed?.inVes ?? false,
      receipt_text: c.receipt_text ?? "",
    });
  };

  const paidProblem = isPaidEdit ? paidEditProblem(payReference, payDate, today) : null;

  const canSubmit =
    (!isEdit || !!editing) &&
    !paidProblem &&
    items.length > 0 &&
    totals.net > 0 &&
    !invalidDeductions &&
    draft.errors.length === 0 &&
    !monthLoading &&
    !monthQuery.isError &&
    (currency === "VES" || rate > 0);

  const handleSubmit = () => {
    if (!canSubmit) {
      toast({ title: paidProblem ?? "Revise los montos del pago", variant: "destructive" });
      return;
    }
    if (isEdit && editPaymentId) {
      editPayment.mutate(
        {
          paymentId: editPaymentId,
          input: {
            currency,
            exchange_rate: rate,
            payment_method_id: methodId || null,
            notes: notes.trim() || null,
            items,
            withholdings: draft.withholdings,
            contributions: draft.contributions,
            month_base_payment_ids: draft.monthBasePaymentIds,
            ...(isPaidEdit ? { payment_reference: payReference.trim(), payment_date: payDate } : {}),
          },
        },
        {
          onSuccess: () => {
            toast({
              title: "Pago actualizado",
              description: isPaidEdit ? "Sigue pagado. El recibo no se envió de nuevo." : undefined,
            });
            onOpenChange(false);
          },
          onError: (e: Error) => {
            monthQuery.refetch();
            toast({ title: "Error", description: e.message, variant: "destructive" });
          },
        }
      );
      return;
    }
    registerPayment.mutate(
      {
        period_id: periodId,
        beneficiary_id: beneficiary.id,
        currency,
        exchange_rate: rate,
        payment_method_id: methodId || null,
        notes: notes.trim() || null,
        items,
        withholdings: draft.withholdings,
        contributions: draft.contributions,
        month_base_payment_ids: draft.monthBasePaymentIds,
      },
      {
        onSuccess: () => {
          toast({ title: "Pago registrado en borrador", description: "Queda pendiente de aprobación." });
          onOpenChange(false);
        },
        onError: (e: Error) => {
          // Another payment of the month changed meanwhile: reload them so the bases are current.
          monthQuery.refetch();
          toast({ title: "Error", description: e.message, variant: "destructive" });
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <DialogTitle className="truncate">{isEdit ? "Editar pago" : "Registrar Pago"} — {beneficiary.full_name}</DialogTitle>
        </DialogHeader>

        {isEdit && !editing ? (
          <div className="flex justify-center py-10">
            {editQuery.isError ? (
              <p className="text-sm text-destructive">No se pudo leer el pago a editar.</p>
            ) : (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            )}
          </div>
        ) : (
        <div className="space-y-4 py-1 min-w-0">
          {isPaidEdit && (
            <PaidEditFields
              idPrefix={`salary-${editPaymentId}`}
              reference={payReference}
              date={payDate}
              today={today}
              onReference={setPayReference}
              onDate={setPayDate}
            />
          )}
          {/* Currency + rate + method */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Moneda</Label>
              <Select value={currency} onValueChange={(v) => changeCurrency(v as PayrollCurrency)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="VES">VES (Bs)</SelectItem>
                  <SelectItem value="USD">USD ($)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Tasa (VES/USD)</Label>
              <Input
                type="number"
                step="any"
                value={exchangeRate}
                disabled={currency === "VES"}
                onChange={(e) => setExchangeRate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Método de pago</Label>
              <Select value={methodId} onValueChange={setMethodId}>
                <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                <SelectContent>
                  {methods.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.label || METHOD_LABELS[m.method_type]}
                    </SelectItem>
                  ))}
                  {methods.length === 0 && (
                    <div className="px-2 py-1.5 text-xs text-muted-foreground">Sin métodos guardados</div>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Selected method details — one datum per line, each copyable */}
          {selectedMethod && (
            <div className="rounded-md border bg-muted/30 p-3">
              <p className="text-xs font-medium mb-1.5">Datos para el pago</p>
              <MethodDetails method={selectedMethod} />
            </div>
          )}

          {/* Line items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Conceptos</Label>
              <Button size="sm" variant="outline" onClick={() => setLines((p) => [...p, newLine()])}>
                <Plus className="h-3 w-3 mr-1" />Agregar línea
              </Button>
            </div>
            {prefilledCount > 0 && (
              <p className="text-xs text-muted-foreground">
                Salieron puestos los conceptos de este trabajador. Revise los montos y quite o agregue líneas si hace falta.
              </p>
            )}
            {lines.map((l) => (
              <div key={l.key} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4 space-y-1">
                  {concepts.length > 0 && (
                    <Select value={l.concept_id ?? ""} onValueChange={(v) => onPickConcept(l.key, v)}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Concepto..." /></SelectTrigger>
                      <SelectContent>
                        {concepts.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name} ({c.concept_kind === "deduction" ? "Deducción" : "Asignación"})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <Input
                    className="h-8 text-xs"
                    placeholder="Descripción"
                    value={l.description}
                    onChange={(e) => updateLine(l.key, { description: e.target.value })}
                  />
                  <button
                    type="button"
                    className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                    onClick={() => updateLine(l.key, { showReceiptText: !l.showReceiptText })}
                  >
                    <FileText className="h-3 w-3" />
                    {l.receipt_text.trim() ? "Texto del recibo (personalizado)" : "Texto del recibo"}
                  </button>
                </div>
                <div className="col-span-3">
                  <Select value={l.concept_kind} onValueChange={(v) => updateLine(l.key, { concept_kind: v as ConceptKind })}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="earning">Asignación</SelectItem>
                      <SelectItem value="deduction">Deducción</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-4 flex gap-1">
                  <Input
                    className="h-8 text-xs"
                    type="number"
                    step={rounding === "net" ? "any" : "0.01"}
                    placeholder={currency === "USD" && l.inVes ? "Monto en Bs" : "Monto"}
                    aria-label={`Monto de ${l.description || "la línea"}${currency === "USD" ? (l.inVes ? " en bolívares" : " en dólares") : ""}`}
                    value={l.amount}
                    onChange={(e) => updateLine(l.key, { amount: e.target.value })}
                  />
                  {currency === "USD" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 w-10 shrink-0 px-0 text-xs"
                      title={l.inVes ? "Monto en bolívares. Pulse para escribirlo en dólares" : "Monto en dólares. Pulse para escribirlo en bolívares"}
                      onClick={() => {
                        const next = toggleLineCurrency({ amount: Number(l.amount) || 0, inVes: l.inVes }, rate);
                        updateLine(l.key, { inVes: next.inVes, amount: next.amount ? String(next.amount) : l.amount === "" ? "" : "0" });
                      }}
                    >
                      {l.inVes ? "Bs" : "$"}
                    </Button>
                  )}
                </div>
                <div className="col-span-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => setLines((p) => (p.length > 1 ? p.filter((x) => x.key !== l.key) : p))}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
                {l.showReceiptText && (
                  <div className="col-span-12 space-y-1">
                    <Textarea
                      rows={3}
                      className="text-xs font-mono"
                      aria-label={`Texto del recibo de ${l.description || "la línea"}`}
                      placeholder={`Vacío: sale "${l.description || "Concepto"}" con su monto`}
                      value={l.receipt_text}
                      onChange={(e) => updateLine(l.key, { receipt_text: e.target.value })}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Solo para este pago. Una fila por línea: Etiqueta | detalle | monto. Variables: {"{monto}"}, {"{dias}"}, {"{valor_dia}"}, {"{salario_mensual}"}.
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>

          <MonthNotes
            applyDeductions={applyDeductions}
            periodName={period?.name}
            monthBase={draft.monthBase}
            laterDiscounting={month.laterDiscounting}
          />

          {/* Totals */}
          <div className="rounded-md border bg-muted/30 p-3 space-y-1 text-sm">
            <div className="flex justify-between"><span>Total asignaciones</span><span>{formatMoney(totals.gross, currency)}</span></div>
            {automaticLines.map((line) => (
              <div key={line.withholding_key ?? line.contribution_key ?? "unpaid"} className="flex justify-between text-xs text-muted-foreground">
                <span>{line.description} (automática)</span>
                <span className="text-right">
                  {currency === "VES"
                    ? formatMoney(line.amount, currency)
                    : `${formatMoney(line.amount, currency)} · ${formatMoney(line.amount_ves ?? 0, "VES")}`}
                </span>
              </div>
            ))}
            <div className="flex justify-between"><span>Total deducciones</span><span>{formatMoney(totals.deductions, currency)}</span></div>
            <div className="flex justify-between font-semibold"><span>Neto a pagar</span><span>{formatMoney(totals.net, currency)}</span></div>
            {currency === "USD" && (
              <div className="flex justify-between text-xs text-muted-foreground"><span>Equivalente en VES</span><span>{formatMoney(netVes, "VES")}</span></div>
            )}
            {invalidDeductions && (
              <p className="flex items-center gap-1 text-xs text-destructive pt-1">
                <AlertTriangle className="h-3 w-3" />Las deducciones no pueden superar las asignaciones.
              </p>
            )}
            {monthQuery.isError && (
              <p className="flex items-center gap-1 text-xs text-destructive pt-1">
                <AlertTriangle className="h-3 w-3" />No se pudieron leer los pagos de este mes del trabajador.
              </p>
            )}
            {draft.errors.map((message) => (
              <p key={message} className="flex items-center gap-1 text-xs text-destructive pt-1">
                <AlertTriangle className="h-3 w-3" />{message}
              </p>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="unpaid-hours" className="text-xs">Horas no trabajadas (permiso no justificado)</Label>
            <Input
              id="unpaid-hours"
              type="number"
              min="0"
              step="any"
              className="w-40"
              value={unpaidHours}
              onChange={(e) => setUnpaidHours(e.target.value)}
              placeholder="0"
            />
            <p className="text-xs text-muted-foreground">
              {beneficiary.monthly_hours
                ? `Trabaja ${beneficiary.monthly_hours} h al mes.` +
                  (draft.hourlyVes ? ` Valor de la hora: ${formatMoney(draft.hourlyVes, "VES")} (sueldo base del mes ÷ horas al mes).` : "")
                : "Para descontar horas, indique en su ficha cuántas horas trabaja al mes."}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Observaciones</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || registerPayment.isPending || editPayment.isPending}>
            {(registerPayment.isPending || editPayment.isPending) && <Loader2 className="animate-spin h-4 w-4 mr-1" />}
            {isEdit ? "Guardar cambios" : "Registrar pago"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface MonthNotesProps {
  applyDeductions: boolean;
  periodName?: string;
  monthBase: MonthBaseSummary | null;
  laterDiscounting: { id: string; label: string; status: string }[];
}

/** Explains what this period discounts and which payments of the month it adds up. */
function MonthNotes({ applyDeductions, periodName, monthBase, laterDiscounting }: MonthNotesProps) {
  const prior = monthBase?.prior ?? [];
  return (
    <>
      {!applyDeductions && (
        <div className="flex gap-2 rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-100">
          <Info className="h-4 w-4 shrink-0" />
          <p>
            {periodName ? `"${periodName}"` : "Este período"} no descuenta retenciones ni parafiscales: se paga completo.
            Se descontarán en el período del mes que sí descuenta, sumando este pago.
          </p>
        </div>
      )}
      {applyDeductions && prior.length > 0 && monthBase && (
        <div className="rounded-md border p-3 text-xs space-y-1">
          <p className="font-medium">Base del mes</p>
          {prior.map((p) => (
            <div key={p.id} className="flex justify-between gap-3 text-muted-foreground">
              <span className="truncate">{p.label}{p.applyDeductions ? " (ya descontó)" : ""}</span>
              <span>{formatMoney(p.contributionBaseVes, "VES")}</span>
            </div>
          ))}
          <div className="flex justify-between gap-3 text-muted-foreground">
            <span>Este pago</span>
            <span>{formatMoney(monthBase.ownContributionVes, "VES")}</span>
          </div>
          <div className="flex justify-between gap-3 font-medium border-t pt-1">
            <span>Total del mes</span>
            <span>{formatMoney(monthBase.contributionBaseVes, "VES")}</span>
          </div>
          {monthBase.islrBaseVes !== monthBase.contributionBaseVes && (
            <p className="text-muted-foreground">Base del AR-I: {formatMoney(monthBase.islrBaseVes, "VES")}.</p>
          )}
        </div>
      )}
      {laterDiscounting.map((p) => (
        <p key={p.id} className="flex items-start gap-1 text-xs text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
          {p.status === "paid"
            ? `"${p.label}" ya está pagado y se calculó sin este pago, así que este monto no entrará en sus retenciones del mes.`
            : `"${p.label}" se calculó sin este pago. Al pagarlo se pedirá recalcularlo para sumar este monto.`}
        </p>
      ))}
    </>
  );
}

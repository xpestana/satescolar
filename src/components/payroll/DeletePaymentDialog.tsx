import { useEffect, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { usePayrollPayments, type PayrollPaymentRow } from "@/hooks/payroll/usePayrollPayments";
import { isPaymentLocked, usePayrollPaymentForEdit } from "@/hooks/payroll/usePayrollPaymentForEdit";
import { formatMoney } from "@/lib/payroll/buildPayrollReceiptData";
import { STATUS_LABELS } from "@/lib/payroll/types";

const DELETE_WORD = "ELIMINAR";

interface DeletePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolId: string;
  payment: PayrollPaymentRow;
}

/** Deletes a payment for good, in two steps: what goes away, then typing ELIMINAR. */
export function DeletePaymentDialog({ open, onOpenChange, schoolId, payment }: DeletePaymentDialogProps) {
  const { toast } = useToast();
  const { deletePayment } = usePayrollPayments(schoolId);
  const details = usePayrollPaymentForEdit(open ? payment.id : null);
  const [step, setStep] = useState<1 | 2>(1);
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (open) {
      setStep(1);
      setTyped("");
    }
  }, [open]);

  const vouchers = (details.data?.withholdings ?? [])
    .filter((w) => w.voucher_number || w.requested_voucher_number)
    .map((w) => `${w.tax_type === "vat" ? "IVA" : "ISLR"} N° ${w.voucher_number ?? w.requested_voucher_number}`);
  const locked = isPaymentLocked(details.data);
  const confirmed = typed.trim().toUpperCase() === DELETE_WORD;
  const name = payment.payroll_beneficiaries?.full_name ?? "Beneficiario";

  const confirm = () => {
    if (!confirmed) return;
    deletePayment.mutate(
      { paymentId: payment.id, confirmation: typed.trim() },
      {
        onSuccess: () => {
          toast({ title: "Pago eliminado", description: vouchers.length > 0 ? "Sus números de comprobante quedaron libres." : undefined });
          onOpenChange(false);
        },
        onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !deletePayment.isPending && onOpenChange(v)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Eliminar pago</DialogTitle>
          <DialogDescription>
            {name} · {payment.payroll_periods?.name ?? "Período"} · {formatMoney(payment.net_amount, payment.currency)} ·{" "}
            {STATUS_LABELS[payment.status]}
          </DialogDescription>
        </DialogHeader>

        {details.isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : locked ? (
          <p className="flex gap-2 text-sm text-destructive py-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            Este pago tiene retenciones ya declaradas o enteradas al SENIAT y no se puede eliminar.
          </p>
        ) : step === 1 ? (
          <div className="space-y-2 py-1 text-sm">
            <p>Se borra para siempre, no se puede deshacer:</p>
            <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
              <li>El pago y todas sus líneas{payment.payment_kind === "invoice" ? " y facturas" : ""}.</li>
              {vouchers.length > 0 ? (
                <li>Los comprobantes {vouchers.join(", ")}. Sus números quedan libres para usarlos otra vez.</li>
              ) : (
                <li>Sus retenciones, si tiene.</li>
              )}
              {payment.status === "paid" && <li>El recibo que ya se envió por correo no se puede recuperar.</li>}
            </ul>
            <p className="text-muted-foreground">Si solo hay que corregir un dato, use Editar en lugar de eliminar.</p>
          </div>
        ) : (
          <div className="space-y-2 py-1">
            <Label htmlFor={`delete-confirm-${payment.id}`}>
              Escriba <span className="font-mono font-semibold">{DELETE_WORD}</span> para confirmar
            </Label>
            <Input
              id={`delete-confirm-${payment.id}`}
              autoFocus
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && confirm()}
            />
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={deletePayment.isPending}>Cancelar</Button>
          {!locked && !details.isLoading && step === 1 && (
            <Button variant="destructive" onClick={() => setStep(2)} disabled={details.isError}>Continuar</Button>
          )}
          {!locked && step === 2 && (
            <Button variant="destructive" onClick={confirm} disabled={!confirmed || deletePayment.isPending}>
              {deletePayment.isPending && <Loader2 className="animate-spin h-4 w-4 mr-1" />}Eliminar para siempre
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

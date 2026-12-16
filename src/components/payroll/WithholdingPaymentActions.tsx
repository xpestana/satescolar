import { useState } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DeletePaymentDialog } from "@/components/payroll/DeletePaymentDialog";
import { PayrollPaymentFormModal } from "@/components/payroll/PayrollPaymentFormModal";
import { SupplierPaymentFormModal } from "@/components/payroll/SupplierPaymentFormModal";
import { usePayrollBeneficiaries } from "@/hooks/payroll/usePayrollBeneficiaries";
import { usePayrollPaymentRow } from "@/hooks/payroll/usePayrollPayments";

interface WithholdingPaymentActionsProps {
  schoolId: string;
  paymentId: string;
  /** Voided vouchers can only be deleted. */
  canEdit: boolean;
}

/** Edit or delete, from a voucher, the payment it belongs to; the same form and checks as in Registro. */
export function WithholdingPaymentActions({ schoolId, paymentId, canEdit }: WithholdingPaymentActionsProps) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const paymentQuery = usePayrollPaymentRow(mode ? paymentId : null);
  const { beneficiaries } = usePayrollBeneficiaries(schoolId);
  const payment = paymentQuery.data;
  const beneficiary = payment ? beneficiaries.find((b) => b.id === payment.beneficiary_id) : undefined;
  const close = () => setMode(null);
  const loading = !!mode && paymentQuery.isLoading;

  return (
    <>
      {canEdit && (
        <Button size="icon" variant="ghost" className="h-8 w-8" title="Editar el pago" aria-label="Editar el pago" disabled={loading} onClick={() => setMode("edit")}>
          {loading && mode === "edit" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pencil className="h-3.5 w-3.5" />}
        </Button>
      )}
      <Button size="icon" variant="ghost" className="h-8 w-8" title="Eliminar el pago" aria-label="Eliminar el pago" disabled={loading} onClick={() => setMode("delete")}>
        {loading && mode === "delete" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5 text-destructive" />}
      </Button>

      {mode === "delete" && payment && (
        <DeletePaymentDialog open onOpenChange={(v) => !v && close()} schoolId={schoolId} payment={payment} />
      )}
      {mode === "edit" && payment && beneficiary && payment.payment_kind === "invoice" && (
        <SupplierPaymentFormModal
          open
          onOpenChange={(v) => !v && close()}
          schoolId={schoolId}
          periodId={payment.period_id}
          supplier={beneficiary}
          editPaymentId={payment.id}
        />
      )}
      {mode === "edit" && payment && beneficiary && payment.payment_kind === "payroll" && (
        <PayrollPaymentFormModal
          open
          onOpenChange={(v) => !v && close()}
          schoolId={schoolId}
          periodId={payment.period_id}
          editPaymentId={payment.id}
          beneficiary={{ id: beneficiary.id, full_name: beneficiary.full_name, monthly_hours: beneficiary.monthly_hours, category: beneficiary.category }}
        />
      )}
    </>
  );
}

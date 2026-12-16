import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DeletePaymentDialog } from "./DeletePaymentDialog";
import type { PayrollPaymentRow } from "@/hooks/payroll/usePayrollPayments";

const deleteMutate = vi.fn();
const toast = vi.fn();
let withholdings: { tax_type: string; status: string; voucher_number: string | null; requested_voucher_number: string | null }[] = [];

vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/hooks/payroll/usePayrollPayments", () => ({
  usePayrollPayments: () => ({ deletePayment: { mutate: deleteMutate, isPending: false } }),
}));
vi.mock("@/hooks/payroll/usePayrollPaymentForEdit", async (original) => ({
  ...(await original<typeof import("@/hooks/payroll/usePayrollPaymentForEdit")>()),
  usePayrollPaymentForEdit: () => ({ data: { withholdings }, isLoading: false, isError: false }),
}));

const payment = {
  id: "p1",
  status: "paid",
  payment_kind: "invoice",
  currency: "VES",
  net_amount: 37090.12,
  payroll_beneficiaries: { full_name: "TOVARTSAT C.A." },
  payroll_periods: { name: "Diciembre 2026 1era quincena" },
} as unknown as PayrollPaymentRow;

const renderDialog = () => render(<DeletePaymentDialog open onOpenChange={vi.fn()} schoolId="s1" payment={payment} />);

describe("DeletePaymentDialog", () => {
  beforeEach(() => {
    deleteMutate.mockReset();
    withholdings = [
      { tax_type: "vat", status: "issued", voucher_number: "20261200000086", requested_voucher_number: null },
      { tax_type: "islr", status: "issued", voucher_number: "20261200000006", requested_voucher_number: null },
    ];
  });

  it("first says what goes away, then asks to type ELIMINAR", () => {
    renderDialog();
    expect(screen.getByText(/IVA N° 20261200000086, ISLR N° 20261200000006/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Eliminar para siempre" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    const confirm = screen.getByRole("button", { name: "Eliminar para siempre" });
    expect(confirm).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/para confirmar/), { target: { value: "eliminar pago" } });
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);
    expect(deleteMutate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/para confirmar/), { target: { value: "eliminar" } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(deleteMutate).toHaveBeenCalledWith({ paymentId: "p1", confirmation: "eliminar" }, expect.anything());
  });

  it("won't delete a payment with declared withholdings", () => {
    withholdings[0].status = "declared";
    renderDialog();
    expect(screen.getByText(/declaradas o enteradas/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continuar" })).not.toBeInTheDocument();
  });
});

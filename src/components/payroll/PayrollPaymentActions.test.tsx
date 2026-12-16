import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PayrollPaymentActions } from "./PayrollPaymentActions";
import type { PayrollPaymentRow } from "@/hooks/payroll/usePayrollPayments";

const markPaid = vi.fn();
const sendReceipt = vi.fn();
const toast = vi.fn();

vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/hooks/payroll/usePayrollRecalculate", () => ({
  usePayrollRecalculate: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/payroll/usePayrollPayments", () => ({
  usePayrollPayments: () => ({
    approvePayment: { mutate: vi.fn(), isPending: false },
    markPaid: { mutate: markPaid, isPending: false },
    sendReceipt: { mutate: sendReceipt, isPending: false },
    voidPayment: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock("@/lib/dateUtils", async (original) => ({
  ...(await original<typeof import("@/lib/dateUtils")>()),
  todayCaracasIso: () => "2026-11-05",
}));

const payment = {
  id: "p1",
  status: "approved",
  currency: "VES",
  net_amount: 870,
  payroll_beneficiaries: { full_name: "Trabajador Prueba" },
} as unknown as PayrollPaymentRow;

function openPayDialog() {
  render(<PayrollPaymentActions schoolId="s1" payment={payment} canApprove />);
  fireEvent.click(screen.getByRole("button", { name: /Pagar/ }));
}

describe("PayrollPaymentActions: pagar", () => {
  beforeEach(() => {
    markPaid.mockReset();
    sendReceipt.mockReset();
    toast.mockReset();
  });

  it("no paga sin referencia", () => {
    openPayDialog();
    expect(screen.getByText(/Trabajador Prueba/)).toBeInTheDocument();
    const confirm = screen.getByRole("button", { name: "Confirmar pago" });
    expect(confirm).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Referencia del pago *"), { target: { value: "   " } });
    expect(confirm).toBeDisabled();
    expect(markPaid).not.toHaveBeenCalled();
  });

  it("no acepta una fecha futura", () => {
    openPayDialog();
    fireEvent.change(screen.getByLabelText("Referencia del pago *"), { target: { value: "000123" } });
    fireEvent.change(screen.getByLabelText("Fecha del pago *"), { target: { value: "2026-11-06" } });
    expect(screen.getByRole("button", { name: "Confirmar pago" })).toBeDisabled();
  });

  it("envía la referencia sin espacios y la fecha elegida", () => {
    openPayDialog();
    fireEvent.change(screen.getByLabelText("Referencia del pago *"), { target: { value: "  000123  " } });
    fireEvent.change(screen.getByLabelText("Fecha del pago *"), { target: { value: "2026-11-04" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pago" }));

    expect(markPaid).toHaveBeenCalledWith(
      { paymentId: "p1", reference: "000123", paymentDate: "2026-11-04" },
      expect.any(Object)
    );
  });

  it("pagar no envía el recibo", () => {
    markPaid.mockImplementation((_input, { onSuccess }) => onSuccess());
    openPayDialog();
    fireEvent.change(screen.getByLabelText("Referencia del pago *"), { target: { value: "000123" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pago" }));

    expect(sendReceipt).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith({
      title: "Pago marcado como pagado",
      description: "Revise el recibo y envíelo con el sobre cuando esté bien.",
    });
  });

  it("envía el recibo solo al pulsar el sobre de un pago pagado", () => {
    sendReceipt.mockImplementation((_id, { onSuccess }) => onSuccess({ emailSent: false, reason: "no-email" }));
    render(<PayrollPaymentActions schoolId="s1" payment={{ ...payment, status: "paid" } as PayrollPaymentRow} canApprove />);
    fireEvent.click(screen.getByRole("button", { name: "Enviar recibo" }));

    expect(sendReceipt).toHaveBeenCalledWith("p1", expect.any(Object));
    expect(toast).toHaveBeenCalledWith({
      title: "No se envió el recibo",
      description: "No tiene correo registrado, así que no se envió el recibo.",
      variant: "destructive",
    });
  });

  it("un pago sin pagar no tiene sobre", () => {
    render(<PayrollPaymentActions schoolId="s1" payment={payment} canApprove />);
    expect(screen.queryByRole("button", { name: "Enviar recibo" })).not.toBeInTheDocument();
  });
});

describe("PayrollPaymentActions: editar y eliminar", () => {
  it("edita con el permiso de aprobar", () => {
    const onEdit = vi.fn();
    render(<PayrollPaymentActions schoolId="s1" payment={{ ...payment, status: "paid" } as PayrollPaymentRow} canApprove onEdit={onEdit} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar pago" }));
    expect(onEdit).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Eliminar pago" })).toBeEnabled();
  });

  it("sin permiso de aprobar no edita ni elimina, y un anulado no se edita", () => {
    const { unmount } = render(<PayrollPaymentActions schoolId="s1" payment={payment} canApprove={false} onEdit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Editar pago" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Eliminar pago" })).toBeDisabled();
    unmount();
    render(<PayrollPaymentActions schoolId="s1" payment={{ ...payment, status: "voided" } as PayrollPaymentRow} canApprove onEdit={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Editar pago" })).not.toBeInTheDocument();
  });
});

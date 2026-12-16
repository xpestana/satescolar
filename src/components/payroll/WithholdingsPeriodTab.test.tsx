import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { WithholdingsPeriodTab } from "./WithholdingsPeriodTab";

const undo = vi.fn();
const row = (id: string, status: string, voucher: string) => ({
  id,
  payment_id: `p-${id}`,
  status,
  tax_type: "vat",
  source: "invoice",
  voucher_number: voucher,
  withheld_ves: 120,
  tax_amount_ves: 160,
  base_ves: 1000,
  rate_pct: 75,
  is_override: false,
  override_reason: null,
  no_withholding_reason: null,
  islr_concept_name: null,
  remittance_ref: null,
  delivered_at: null,
  beneficiary_snapshot: { name: `Proveedor ${id}` },
  agent_snapshot: {},
  payroll_purchase_documents: null,
  payroll_beneficiaries: null,
});
let rows: ReturnType<typeof row>[] = [];

vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ has: () => false }) }));
vi.mock("@/hooks/payroll/usePayrollTaxConfig", () => ({ usePayrollTaxConfig: () => ({ settings: null }) }));
vi.mock("@/hooks/payroll/usePayrollWithholdings", () => ({
  usePayrollWithholdings: () => ({
    rows,
    isLoading: false,
    setStatus: { mutate: vi.fn(), isPending: false },
    undoStatus: { mutate: undo, isPending: false },
    sendVoucher: { mutate: vi.fn(), isPending: false },
  }),
}));

describe("WithholdingsPeriodTab: deshacer estado", () => {
  beforeEach(() => {
    undo.mockReset();
    rows = [row("a", "declared", "20261200000080"), row("b", "remitted", "20261200000081"), row("c", "issued", "20261200000082")];
  });

  it("vuelve un paso atrás las declaradas y enteradas, con motivo", () => {
    render(<WithholdingsPeriodTab schoolId="s1" taxType="vat" />);
    const button = screen.getByRole("button", { name: /Deshacer estado/ });
    expect(button).toBeDisabled();

    const boxes = screen.getAllByRole("checkbox", { name: "Seleccionar retención" });
    fireEvent.click(boxes[0]);
    fireEvent.click(boxes[1]);
    expect(button).toBeEnabled();
    fireEvent.click(button);

    expect(screen.getByText(/1 enterada\(s\) vuelven a declarada/)).toBeInTheDocument();
    expect(screen.getByText(/1 declarada\(s\) vuelven a emitida/)).toBeInTheDocument();
    const confirm = screen.getByRole("button", { name: "Deshacer" });
    expect(confirm).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Motivo *"), { target: { value: "Quincena equivocada" } });
    fireEvent.click(confirm);
    expect(undo).toHaveBeenCalledWith({ ids: ["a", "b"], reason: "Quincena equivocada" }, expect.anything());
  });

  it("no deshace una emitida", () => {
    render(<WithholdingsPeriodTab schoolId="s1" taxType="vat" />);
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Seleccionar retención" })[2]);
    expect(screen.getByRole("button", { name: /Deshacer estado/ })).toBeDisabled();
  });
});

// An example ISLR voucher with the school's own data, to preview how the signature and stamp print.

import type { VoucherData } from "./buildWithholdingVoucherData";

interface SchoolFiscalData {
  name: string | null;
  rif: string | null;
  address: string | null;
}

export function sampleIslrVoucher(school: SchoolFiscalData | null | undefined): VoucherData {
  return {
    title: "Comprobante de retención de ISLR (ejemplo)",
    taxType: "islr",
    fiscalYear: "2026",
    fiscalMonth: "01",
    operation: {
      date: "15/01/2026",
      invoiceNumber: "000123",
      debitNoteNumber: "",
      controlNumber: "00-000123",
      transactionType: "01-Factura",
      totalVes: 11600,
      exemptVes: 0,
      baseVes: 10000,
      vatRatePct: 16,
      taxVes: 1600,
      conceptCode: "EJEMPLO",
      ratePct: 2,
      subtrahendVes: 0,
      withheldVes: 200,
    },
    voucherNumber: "EJEMPLO",
    issueDate: "15/01/2026",
    deliveryDate: "—",
    fiscalPeriod: "01/01/2026 al 31/01/2026",
    agent: {
      name: school?.name?.trim() || "—",
      taxId: school?.rif?.trim() || "—",
      address: school?.address?.trim() || "—",
    },
    supplier: { name: "PROVEEDOR DE EJEMPLO, C.A.", taxId: "J-00000000-0", address: "—", email: "—" },
    documentLabel: "Factura",
    documentNumber: "000123",
    controlNumber: "00-000123",
    documentDate: "15/01/2026",
    rows: [],
    ratePct: 2,
    withheldVes: 200,
    conceptName: null,
    isVoided: false,
    netToPayVes: 11400,
  };
}

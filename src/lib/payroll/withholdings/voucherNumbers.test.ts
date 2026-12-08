import { describe, expect, it } from "vitest";
import { formatVoucherNumber, suggestVoucherNumbers, voucherNumberProblems, type TakenVoucherNumbers } from "./voucherNumbers";

const taken: TakenVoucherNumbers = {
  vat: new Set(["20261200000079", "20261200000081"]),
  islr: new Set(["20261200000001"]),
};

describe("voucher numbers", () => {
  it("formats year, month and an 8-digit consecutive", () => {
    expect(formatVoucherNumber("2026-12-08", 80)).toBe("20261200000080");
  });

  it("suggests the next free numbers, skipping taken ones", () => {
    expect(suggestVoucherNumbers({ nextSeq: 79, date: "2026-12-08", taken: taken.vat, count: 3 })).toEqual([
      "20261200000080",
      "20261200000082",
      "20261200000083",
    ]);
    expect(suggestVoucherNumbers({ nextSeq: 2, date: "2026-12-08", taken: taken.islr, count: 1 })).toEqual(["20261200000002"]);
  });

  it("wraps after 99999999 and starts at 1 with a bad consecutive", () => {
    expect(suggestVoucherNumbers({ nextSeq: 99999999, date: "2026-12-08", taken: new Set(), count: 2 })).toEqual([
      "20261299999999",
      "20261200000001",
    ]);
    expect(suggestVoucherNumbers({ nextSeq: 0, date: "2026-12-08", taken: new Set(), count: 1 })).toEqual(["20261200000001"]);
  });

  it("accepts empty and free numbers, per tax", () => {
    expect(
      voucherNumberProblems(
        [
          { prefix: "", taxType: "vat", number: "20261200000080" },
          { prefix: "", taxType: "islr", number: "20261200000080" },
          { prefix: "", taxType: "islr", number: "" },
        ],
        taken
      )
    ).toEqual([]);
  });

  it("rejects bad formats, repeats in the payment and numbers the school already has", () => {
    expect(
      voucherNumberProblems(
        [
          { prefix: "Factura 1: ", taxType: "vat", number: "123" },
          { prefix: "Factura 1: ", taxType: "islr", number: "20261200000001" },
          { prefix: "Factura 2: ", taxType: "vat", number: "20261200000090" },
          { prefix: "Factura 3: ", taxType: "vat", number: "20261200000090" },
        ],
        taken
      )
    ).toEqual([
      "Factura 1: El comprobante de IVA debe tener 14 dígitos (año, mes y consecutivo).",
      "Factura 1: El comprobante de ISLR N° 20261200000001 ya existe en este colegio.",
      "Factura 3: El comprobante de IVA N° 20261200000090 está repetido en este pago.",
    ]);
  });
});

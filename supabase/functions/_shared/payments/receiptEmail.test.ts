import { describe, expect, it } from "vitest";
import {
  buildReceiptEmailHtml,
  paymentFamilyIds,
  receiptEmailSubject,
  safePdfFileName,
  validPdfBase64,
} from "./receiptEmail.ts";

const pdf = btoa("%PDF-1.3\n" + "x".repeat(200));

describe("validPdfBase64", () => {
  it("accepts a base64 PDF and strips whitespace", () => {
    expect(validPdfBase64(pdf)).toBe(pdf);
    expect(validPdfBase64(`${pdf.slice(0, 40)}\n${pdf.slice(40)}`)).toBe(pdf);
  });

  it("rejects anything that is not a PDF, too short or too big", () => {
    expect(validPdfBase64(btoa("<html>" + "x".repeat(200)))).toBeNull();
    expect(validPdfBase64("JVBERi0x")).toBeNull();
    expect(validPdfBase64("A".repeat(4_000_001))).toBeNull();
    expect(validPdfBase64(`${pdf}<script>`)).toBeNull();
    expect(validPdfBase64(null)).toBeNull();
  });
});

describe("safePdfFileName", () => {
  it("keeps safe names and forces .pdf", () => {
    expect(safePdfFileName("recibo_016836.pdf")).toBe("recibo_016836.pdf");
    expect(safePdfFileName("../../etc/passwd")).toBe("etc-passwd.pdf");
    expect(safePdfFileName("")).toBe("recibo.pdf");
    expect(safePdfFileName(42)).toBe("recibo.pdf");
  });
});

describe("paymentFamilyIds", () => {
  it("joins the payment's family with its students' families, without repeats", () => {
    expect(paymentFamilyIds("f1", [{ family_id: "f1" }, { family_id: "f2" }, { family_id: null }])).toEqual(["f1", "f2"]);
    expect(paymentFamilyIds(null, [])).toEqual([]);
  });
});

describe("receipt email", () => {
  it("names the invoice in the subject when there is one", () => {
    expect(receiptEmailSubject({ schoolName: "Go For English", invoiceNumber: "016836" })).toBe(
      "Recibo de pago N° 016836 - Go For English",
    );
    expect(receiptEmailSubject({ schoolName: "Go For English", invoiceNumber: " " })).toBe("Recibo de pago - Go For English");
  });

  it("escapes the data it prints", () => {
    const html = buildReceiptEmailHtml({
      schoolName: "<b>Colegio</b>",
      logoUrl: null,
      invoiceNumber: "<script>",
      paymentDate: "2026-12-03",
      totalVes: 15637,
    });
    expect(html).toContain("&lt;b&gt;Colegio&lt;/b&gt;");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("3/12/2026");
    expect(html).toContain("Bs. 15.637,00");
  });
});

import { describe, expect, it } from "vitest";
import { base64Size, buildPayrollEmailLogRow, type PayrollEmailContext } from "./emailLogCore";

const context: PayrollEmailContext = {
  schoolId: "s1",
  kind: "withholding_voucher",
  trigger: "manual",
  functionName: "send-withholding-voucher",
  beneficiaryId: "b1",
  beneficiaryName: " TOVARTSAT C.A. ",
  beneficiaryCategory: "supplier",
  withholdingId: "w1",
  reference: "20261200000086",
  sentBy: "u1",
  sentByName: "Ana",
  metadata: { tax_type: "vat" },
};

describe("buildPayrollEmailLogRow", () => {
  it("records a sent email as it went out", () => {
    const row = buildPayrollEmailLogRow({
      context,
      email: {
        to: [" prov@example.com "],
        subject: "Comprobante de retención IVA 20261200000086",
        html: "<p>Hola</p>  \n<p>fin</p>",
        attachments: [{ filename: "c.pdf", content: "JVBERi0=", contentType: "application/pdf" }],
      },
      result: { sent: true },
      sender: "no-reply@satescolar.com",
      durationMs: 812.4,
    });
    expect(row).toMatchObject({
      school_id: "s1",
      kind: "withholding_voucher",
      status: "sent",
      error: null,
      recipients: ["prov@example.com"],
      bcc: [],
      sender: "no-reply@satescolar.com",
      subject: "Comprobante de retencion IVA 20261200000086",
      html_body: "<p>Hola</p>\n<p>fin</p>",
      attachments: [{ filename: "c.pdf", content_type: "application/pdf", size_bytes: 5 }],
      beneficiary_name: "TOVARTSAT C.A.",
      reference: "20261200000086",
      sent_by: "u1",
      trigger: "manual",
      duration_ms: 812,
      metadata: { function: "send-withholding-voucher", tax_type: "vat" },
    });
  });

  it("keeps the error of a failed send", () => {
    const row = buildPayrollEmailLogRow({ context, email: { to: ["a@b.c"], subject: "x" }, result: { sent: false, error: "timeout" } });
    expect(row.status).toBe("failed");
    expect(row.error).toBe("timeout");
    expect(buildPayrollEmailLogRow({ context, email: { to: ["a@b.c"], subject: "x" }, result: { sent: false } }).error).toBe("Error desconocido");
  });

  it("records why nothing was sent", () => {
    const row = buildPayrollEmailLogRow({
      context: { ...context, kind: "monthly_report", trigger: "cron", sentBy: null },
      email: { to: [], subject: "Reporte" },
      result: null,
      skipReason: "Sin correo",
    });
    expect(row).toMatchObject({ status: "skipped", error: "Sin correo", recipients: [], trigger: "cron", sent_by: null, duration_ms: null });
  });
});

describe("base64Size", () => {
  it("counts bytes without decoding", () => {
    expect(base64Size("")).toBe(0);
    expect(base64Size(btoa("abc"))).toBe(3);
    expect(base64Size(btoa("abcd"))).toBe(4);
    expect(base64Size(btoa("abcde"))).toBe(5);
  });
});

import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildEmailLogWorkbook, emailLogRowCells, fitLogo, schoolHeaderLines, EMAIL_LOG_COLUMNS } from "./emailLogExcel";
import { describeEmailLogFilters, defaultEmailLogFilters, emailLogDateBounds, emailLogSearchTerm, countByStatus, type PayrollEmailLogRow } from "./emailLog";
import type { PdfSchoolInfo } from "@/lib/export-utils";

// 1×1 PNG
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const school: PdfSchoolInfo = {
  name: "Unidad Educativa Privada El Buen Maestro",
  deaCode: "PD00001",
  address: "Av. Principal",
  state: "Bolívar",
  municipality: "Caroní",
  city: "Puerto Ordaz",
  parish: "Unare",
  rif: "J-12345678-9",
  phone: "0286-1234567",
};

const row: PayrollEmailLogRow = {
  id: "1",
  created_at: "2026-12-10T17:17:09Z",
  kind: "withholding_voucher",
  status: "sent",
  error: null,
  recipients: ["prov@example.com"],
  bcc: [],
  sender: "no-reply@satescolar.com",
  subject: "Comprobante de retencion IVA 20261200000086",
  attachments: [{ filename: "c.pdf", content_type: "application/pdf", size_bytes: 1000 }],
  beneficiary_id: "b",
  beneficiary_name: "TOVARTSAT C.A.",
  beneficiary_category: "supplier",
  payment_id: "p",
  withholding_id: "w",
  reference: "20261200000086",
  sent_by: "u",
  sent_by_name: "Ana Pérez",
  trigger: "manual",
  duration_ms: 900,
  metadata: {},
};

const filters = { ...defaultEmailLogFilters("2026-12-11"), kind: "withholding_voucher" as const };

describe("email log report", () => {
  it("maps a row to the columns, in Venezuelan time", () => {
    const cells = emailLogRowCells(row);
    expect(cells).toHaveLength(EMAIL_LOG_COLUMNS.length);
    expect(cells.slice(0, 4)).toEqual(["10/12/2026", expect.stringMatching(/^01:17:09/), "Comprobante de retención", "Enviado"]);
    expect(cells[7]).toBe("Proveedor");
    expect(cells[10]).toBe("c.pdf");
    expect(emailLogRowCells({ ...row, trigger: "cron", sent_by_name: null })[12]).toBe("Sistema");
  });

  it("describes the filters and the school", () => {
    expect(describeEmailLogFilters(filters)).toBe("Del 01/12/2026 al 11/12/2026 · Tipo: Comprobante de retención");
    expect(schoolHeaderLines(school)).toEqual([
      "RIF: J-12345678-9   ·   Código DEA: PD00001",
      "Av. Principal — Unare, Caroní, Bolívar",
      "Teléfono: 0286-1234567",
    ]);
    expect(fitLogo(400, 200)).toEqual({ width: 160, height: 80 });
    expect(fitLogo(50, 50)).toEqual({ width: 50, height: 50 });
  });

  it("queries whole days in Venezuelan time and cleans the search", () => {
    expect(emailLogDateBounds({ from: "2026-12-01", to: "2026-12-31" })).toEqual({
      gte: "2026-12-01T00:00:00-04:00",
      lt: "2027-01-01T00:00:00-04:00",
    });
    expect(emailLogDateBounds({ from: "", to: "" })).toEqual({ gte: null, lt: null });
    expect(emailLogSearchTerm("  TOVAR,(%) Tsat ")).toBe("tovar tsat");
    expect(countByStatus([{ status: "sent" }, { status: "skipped" }, { status: "sent" }])).toEqual({ sent: 2, failed: 0, skipped: 1 });
  });

  it("builds a workbook with the logo, letterhead, table and totals", async () => {
    const buffer = await buildEmailLogWorkbook({
      rows: [row, { ...row, id: "2", status: "failed", error: "timeout" }],
      filters,
      school,
      logo: { dataUrl: PNG, width: 1, height: 1 },
      generatedBy: "Ana Pérez",
      generatedAt: new Date("2026-12-11T15:00:00Z"),
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const ws = wb.getWorksheet("Correos enviados")!;
    expect(ws.getImages()).toHaveLength(1);
    expect(ws.getCell("C1").value).toBe(school.name);
    expect(ws.getCell("C2").value).toBe("RIF: J-12345678-9   ·   Código DEA: PD00001");

    const values: string[] = [];
    ws.eachRow((r) => values.push((r.values as unknown[]).filter((v) => v != null).join(" | ")));
    const text = values.join("\n");
    expect(text).toContain("Reporte de correos enviados — Nómina");
    expect(text).toContain("Del 01/12/2026 al 11/12/2026 · Tipo: Comprobante de retención");
    expect(text).toContain("por Ana Pérez");
    expect(text).toContain("Fecha | Hora | Tipo | Estado");
    expect(text).toContain("TOVARTSAT C.A.");
    expect(text).toContain("Falló");
    expect(text).toContain("Total de correos | 2");
  });

  it("works without logo or school data", async () => {
    const buffer = await buildEmailLogWorkbook({ rows: [], filters });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const ws = wb.getWorksheet("Correos enviados")!;
    expect(ws.getImages()).toHaveLength(0);
    expect(ws.getCell("A2").value).toBe("Reporte de correos enviados — Nómina");
  });
});

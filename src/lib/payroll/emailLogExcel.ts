/**
 * Excel report of the payroll email log, with the school's logo and letterhead. `exceljs` is the
 * only installed library that embeds images; it's loaded on demand so the page doesn't carry it.
 */
import type { PdfSchoolInfo } from "@/lib/export-utils";
import {
  EMAIL_KIND_LABELS,
  EMAIL_STATUS_LABELS,
  EMAIL_TRIGGER_LABELS,
  categoryLabel,
  countByStatus,
  describeEmailLogFilters,
  formatLogDate,
  formatLogTime,
  type EmailLogFilters,
  type PayrollEmailLogRow,
} from "./emailLog";

export const EMAIL_LOG_COLUMNS: { header: string; width: number }[] = [
  { header: "Fecha", width: 12 },
  { header: "Hora", width: 13 },
  { header: "Tipo", width: 24 },
  { header: "Estado", width: 12 },
  { header: "Destinatario(s)", width: 32 },
  { header: "Copia oculta", width: 26 },
  { header: "Beneficiario", width: 30 },
  { header: "Categoría", width: 16 },
  { header: "Asunto", width: 44 },
  { header: "Referencia", width: 22 },
  { header: "Adjuntos", width: 26 },
  { header: "Motivo / error", width: 34 },
  { header: "Enviado por", width: 24 },
  { header: "Origen", width: 12 },
];

/** One row of the table, in column order. */
export function emailLogRowCells(row: PayrollEmailLogRow): string[] {
  return [
    formatLogDate(row.created_at),
    formatLogTime(row.created_at),
    EMAIL_KIND_LABELS[row.kind] ?? row.kind,
    EMAIL_STATUS_LABELS[row.status] ?? row.status,
    row.recipients.join(", "),
    row.bcc.join(", "),
    row.beneficiary_name ?? "",
    categoryLabel(row.beneficiary_category),
    row.subject,
    row.reference ?? "",
    row.attachments.map((a) => a.filename).join(", "),
    row.error ?? "",
    row.sent_by_name ?? (row.trigger === "cron" ? "Sistema" : ""),
    EMAIL_TRIGGER_LABELS[row.trigger] ?? row.trigger,
  ];
}

/** Letterhead lines under the school name. */
export function schoolHeaderLines(school: PdfSchoolInfo | undefined): string[] {
  if (!school) return [];
  const ids = [school.rif ? `RIF: ${school.rif}` : "", school.deaCode ? `Código DEA: ${school.deaCode}` : ""].filter(Boolean).join("   ·   ");
  const place = [school.parish, school.municipality, school.state].filter(Boolean).join(", ");
  const address = [school.address, place].filter(Boolean).join(" — ");
  const phone = school.phone ? `Teléfono: ${school.phone}` : "";
  return [ids, address, phone].filter(Boolean);
}

/** Logo size in the sheet: at most 90 px tall and 160 px wide, keeping its shape. */
export function fitLogo(width: number, height: number, maxW = 160, maxH = 90): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: maxH, height: maxH };
  const scale = Math.min(maxW / width, maxH / height, 1);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export interface EmailLogReportInput {
  rows: PayrollEmailLogRow[];
  filters: EmailLogFilters;
  school?: PdfSchoolInfo;
  /** PNG data URL with its size in pixels. */
  logo?: { dataUrl: string; width: number; height: number } | null;
  generatedBy?: string | null;
  generatedAt?: Date;
}

const BLUE = "FF2E75B6";
const DARK = "FF1F4E78";
const GRID = "FFBFBFBF";
const STATUS_FILL: Record<string, string> = { sent: "FFE2EFDA", failed: "FFFCE4E4", skipped: "FFFFF2CC" };

export async function buildEmailLogWorkbook(input: EmailLogReportInput): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "SAT Escolar";
  wb.created = input.generatedAt ?? new Date();
  const ws = wb.addWorksheet("Correos enviados", { views: [{ showGridLines: false }] });
  const lastCol = EMAIL_LOG_COLUMNS.length;
  ws.columns = EMAIL_LOG_COLUMNS.map((c) => ({ width: c.width }));

  // Letterhead: logo on the left (columns A–B), text from column C.
  const textCol = input.logo ? 3 : 1;
  const lines: { text: string; bold?: boolean; size?: number; color?: string }[] = [
    { text: input.school?.name ?? "", bold: true, size: 14, color: DARK },
    ...schoolHeaderLines(input.school).map((text) => ({ text, size: 10 })),
  ].filter((l) => l.text);
  const headerRows = Math.max(lines.length, input.logo ? 5 : 0);
  for (let i = 0; i < headerRows; i++) {
    const r = i + 1;
    ws.getRow(r).height = 18;
    const line = lines[i];
    if (!line) continue;
    ws.mergeCells(r, textCol, r, lastCol);
    const cell = ws.getCell(r, textCol);
    cell.value = line.text;
    cell.font = { bold: !!line.bold, size: line.size ?? 10, color: line.color ? { argb: line.color } : undefined };
    cell.alignment = { vertical: "middle" };
  }
  if (input.logo) {
    const id = wb.addImage({ base64: input.logo.dataUrl, extension: "png" });
    ws.addImage(id, { tl: { col: 0.15, row: 0.15 }, ext: fitLogo(input.logo.width, input.logo.height) });
  }

  // Title and filters.
  let r = headerRows + 2;
  ws.mergeCells(r, 1, r, lastCol);
  const title = ws.getCell(r, 1);
  title.value = "Reporte de correos enviados — Nómina";
  title.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: DARK } };
  title.alignment = { vertical: "middle", horizontal: "center" };
  ws.getRow(r).height = 22;
  r++;
  const generatedAt = input.generatedAt ?? new Date();
  const meta = [
    describeEmailLogFilters(input.filters),
    `Generado el ${formatLogDate(generatedAt.toISOString())} a las ${formatLogTime(generatedAt.toISOString())}${input.generatedBy ? ` por ${input.generatedBy}` : ""}`,
  ];
  for (const text of meta) {
    ws.mergeCells(r, 1, r, lastCol);
    const c = ws.getCell(r, 1);
    c.value = text;
    c.font = { size: 10, italic: true, color: { argb: "FF555555" } };
    r++;
  }
  r++;

  // Table.
  const border = { style: "thin" as const, color: { argb: GRID } };
  const box = { top: border, bottom: border, left: border, right: border };
  const headerRowIdx = r;
  const header = ws.getRow(headerRowIdx);
  EMAIL_LOG_COLUMNS.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BLUE } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = box;
  });
  header.height = 20;
  for (const row of input.rows) {
    r++;
    const excelRow = ws.getRow(r);
    emailLogRowCells(row).forEach((value, i) => {
      const cell = excelRow.getCell(i + 1);
      cell.value = value;
      cell.border = box;
      cell.alignment = { vertical: "top", wrapText: true };
      cell.font = { size: 10 };
    });
    excelRow.getCell(4).fill = { type: "pattern", pattern: "solid", fgColor: { argb: STATUS_FILL[row.status] ?? "FFFFFFFF" } };
  }
  if (input.rows.length > 0) {
    ws.autoFilter = { from: { row: headerRowIdx, column: 1 }, to: { row: r, column: lastCol } };
  }
  ws.views = [{ state: "frozen", ySplit: headerRowIdx, showGridLines: false }];

  // Totals by status.
  r += 2;
  const counts = countByStatus(input.rows);
  const totals: [string, number][] = [
    ["Total de correos", input.rows.length],
    [EMAIL_STATUS_LABELS.sent, counts.sent],
    [EMAIL_STATUS_LABELS.failed, counts.failed],
    [EMAIL_STATUS_LABELS.skipped, counts.skipped],
  ];
  for (const [label, value] of totals) {
    const labelCell = ws.getCell(r, 1);
    ws.mergeCells(r, 1, r, 2);
    labelCell.value = label;
    labelCell.font = { bold: true, size: 10 };
    labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF2CC" } };
    labelCell.border = box;
    const valueCell = ws.getCell(r, 3);
    valueCell.value = value;
    valueCell.font = { bold: true, size: 10 };
    valueCell.alignment = { horizontal: "left" };
    valueCell.border = box;
    r++;
  }

  ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

/**
 * The logo ready for the sheet, in the browser: shown at most 160×90 px, so it's stored at 2× that
 * (sharp when zoomed) instead of its original size, which can weigh megabytes.
 */
export function prepareReportLogo(dataUrl: string, maxSide = 320): Promise<{ dataUrl: string; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { naturalWidth: w, naturalHeight: h } = img;
      if (!(w > 0) || !(h > 0)) return resolve(null);
      const scale = Math.min(1, maxSide / Math.max(w, h));
      if (scale === 1) return resolve({ dataUrl, width: w, height: h });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve({ dataUrl, width: w, height: h });
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve({ dataUrl: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export function emailLogFileName(filters: EmailLogFilters): string {
  return `correos-nomina_${filters.from || "inicio"}_${filters.to || "hoy"}.xlsx`;
}

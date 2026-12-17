/**
 * Draws the payment receipt ("Recibo de pago") in the layout the schools asked for (Dec 2026):
 * logo and blue title, a faint watermark with the logo and the school's name, the student /
 * date / representative fields, the "Concepto · Monto · Descuento" and "Método de Pago · Tasa ·
 * Referencia" tables with light-blue headers, and the address and email at the bottom.
 * Same colors for every school for now; only the school's own data changes.
 *
 * This is the system's own receipt. It does NOT replace the fiscal invoice printed over the
 * school's pre-printed form (`printInvoiceOverlay`, template from /formatos).
 */
import jsPDF from "jspdf";
import autoTable, { type CellHookData } from "jspdf-autotable";
import type { PaymentReceiptData } from "./receiptData";

type Rgb = [number, number, number];

const TITLE_BLUE: Rgb = [31, 78, 121];
const TITLE_SHADOW: Rgb = [91, 155, 213];
const HEADER_FILL: Rgb = [141, 180, 226];
const WATERMARK_TEXT: Rgb = [214, 223, 233];
const VOID_RED: Rgb = [200, 30, 30];

const PAGE_W = 215.9;
const PAGE_H = 279.4;
const TABLE_X = 11.5;
const TABLE_W = PAGE_W - TABLE_X * 2;
const FIELD_X = 16;
const RIGHT_FIELD_X = 144;
const FOOTER_TOP = 252;
/** The logo is embedded once and reused by the header and the watermark of every page. */
const LOGO_ALIAS = "school-logo";

interface ImageBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Fits an image into a box keeping its proportions, centered. */
function fitImage(doc: jsPDF, dataUrl: string, box: ImageBox): ImageBox | null {
  try {
    const { width, height } = doc.getImageProperties(dataUrl);
    if (!width || !height) return null;
    const scale = Math.min(box.w / width, box.h / height);
    const w = width * scale;
    const h = height * scale;
    return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
  } catch {
    return null;
  }
}

/** Writes text shrinking it until it fits `maxW` (never below `minSize`), then cuts it with "…". */
function fitText(doc: jsPDF, value: string, x: number, y: number, maxW: number, size: number, minSize = 7) {
  let s = size;
  doc.setFontSize(s);
  while (s > minSize && doc.getTextWidth(value) > maxW) doc.setFontSize((s -= 0.25));
  let out = value;
  while (out.length > 1 && doc.getTextWidth(out) > maxW) out = out.slice(0, -2) + "…";
  doc.text(out, x, y);
}

/** "Label: value", the label in bold, the value shrunk to fit up to `maxX`. */
function field(doc: jsPDF, label: string, value: string, x: number, y: number, maxX: number) {
  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(label, x, y);
  const valueX = x + doc.getTextWidth(label) + 2;
  doc.setFont("helvetica", "normal");
  fitText(doc, value, valueX, y, maxX - valueX, 11);
}

function withOpacity(doc: jsPDF, opacity: number, draw: () => void) {
  const GState = (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState;
  doc.saveGraphicsState();
  doc.setGState(new GState({ opacity }) as Parameters<jsPDF["setGState"]>[0]);
  draw();
  doc.restoreGraphicsState();
}

function drawWatermark(doc: jsPDF, data: PaymentReceiptData, logo: string | null) {
  if (logo) {
    const box = fitImage(doc, logo, { x: 40, y: 84, w: 136, h: 74 });
    if (box) withOpacity(doc, 0.16, () => doc.addImage(logo, "PNG", box.x, box.y, box.w, box.h, LOGO_ALIAS));
  }
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...WATERMARK_TEXT);
  let size = 54;
  doc.setFontSize(size);
  while (size > 20 && doc.getTextWidth(data.school.name) > 160) doc.setFontSize((size -= 1));
  doc.text(data.school.name, PAGE_W / 2, 186, { align: "center" });
}

function drawVoidStamp(doc: jsPDF) {
  withOpacity(doc, 0.35, () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(80);
    doc.setTextColor(...VOID_RED);
    doc.text("ANULADO", PAGE_W / 2, PAGE_H / 2, { align: "center", angle: 30 });
  });
}

function drawHeader(doc: jsPDF, data: PaymentReceiptData, logo: string | null) {
  const logoBox = logo ? fitImage(doc, logo, { x: 22, y: 38, w: 46, h: 34 }) : null;
  if (logo && logoBox) doc.addImage(logo, "PNG", logoBox.x, logoBox.y, logoBox.w, logoBox.h, LOGO_ALIAS);

  // Title in dark blue over a light-blue shadow, like the model.
  const titleX = logoBox ? 130 : PAGE_W / 2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(30);
  doc.setTextColor(...TITLE_SHADOW);
  doc.text("RECIBO DE PAGO", titleX + 0.7, 58.7, { align: "center" });
  doc.setTextColor(...TITLE_BLUE);
  doc.text("RECIBO DE PAGO", titleX, 58, { align: "center" });

  const subtitle = [data.school.name, data.school.rif ? `RIF: ${data.school.rif}` : ""].filter(Boolean).join("  ·  ");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(subtitle, titleX, 66, { align: "center", maxWidth: 120 });
}

function drawFields(doc: jsPDF, data: PaymentReceiptData) {
  field(doc, "Estudiante (s):", data.students, FIELD_X, 94, RIGHT_FIELD_X - 4);
  field(doc, "Fecha:", data.date, RIGHT_FIELD_X, 94, PAGE_W - 12);
  field(doc, "Representante:", data.representative, FIELD_X, 103, RIGHT_FIELD_X - 4);
  if (data.invoiceNumber) field(doc, "Factura N°:", data.invoiceNumber, RIGHT_FIELD_X, 103, PAGE_W - 12);
  field(doc, "C.I / RIF:", data.representativeId, FIELD_X, 112, RIGHT_FIELD_X - 4);
  if (data.controlNumber) field(doc, "Control N°:", data.controlNumber, RIGHT_FIELD_X, 112, PAGE_W - 12);
}

/** "Dirección: …" centered, the label in bold, wrapped over the lines it needs. */
function centeredLabelText(doc: jsPDF, label: string, value: string, y: number, maxW: number): number {
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  const lines = doc.splitTextToSize(`${label} ${value}`, maxW) as string[];
  lines.forEach((line, i) => {
    const lineY = y + i * 4.6;
    if (i > 0 || !line.startsWith(label)) {
      doc.text(line, PAGE_W / 2, lineY, { align: "center" });
      return;
    }
    const rest = line.slice(label.length);
    doc.setFont("helvetica", "bold");
    const labelW = doc.getTextWidth(label);
    doc.setFont("helvetica", "normal");
    const startX = PAGE_W / 2 - (labelW + doc.getTextWidth(rest)) / 2;
    doc.setFont("helvetica", "bold");
    doc.text(label, startX, lineY);
    doc.setFont("helvetica", "normal");
    doc.text(rest, startX + labelW, lineY);
  });
  return y + lines.length * 4.6;
}

function drawFooter(doc: jsPDF, data: PaymentReceiptData) {
  doc.setTextColor(0);
  let y = FOOTER_TOP + 4;
  if (data.school.address) y = centeredLabelText(doc, "Dirección:", data.school.address, y, 150);
  const contact = [data.school.email, data.school.phone ? `Teléfono: ${data.school.phone}` : ""].filter(Boolean).join("   ·   ");
  if (data.school.email) centeredLabelText(doc, "Correo:", contact, y, 150);
  else if (contact) centeredLabelText(doc, "Contacto:", contact, y, 150);
}

function lastTableY(doc: jsPDF, fallback: number): number {
  return (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? fallback;
}

const tableStyles = {
  theme: "grid" as const,
  margin: { left: TABLE_X, right: TABLE_X, top: 20, bottom: PAGE_H - FOOTER_TOP + 2 },
  tableWidth: TABLE_W,
  styles: {
    font: "helvetica",
    fontSize: 10,
    textColor: 0 as const,
    lineColor: 0 as const,
    lineWidth: 0.25,
    halign: "center" as const,
    valign: "middle" as const,
    cellPadding: 1.6,
    fillColor: false as const,
  },
  headStyles: { fillColor: HEADER_FILL, textColor: 0 as const, fontStyle: "bold" as const, fontSize: 11.5 },
  columnStyles: { 0: { cellWidth: TABLE_W / 3 }, 1: { cellWidth: TABLE_W / 3 }, 2: { cellWidth: TABLE_W / 3 } },
};

/** Builds the receipt. `logo` is the school's logo as a PNG data URL (or null). */
export function generatePaymentReceiptPdf(data: PaymentReceiptData, logo: string | null): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter", compress: true });
  const watermarked = new Set<number>();
  const watermark = () => {
    const page = doc.getCurrentPageInfo().pageNumber;
    if (watermarked.has(page)) return;
    watermarked.add(page);
    drawWatermark(doc, data, logo);
  };

  watermark();
  drawHeader(doc, data, logo);
  drawFields(doc, data);

  const totalRowIndex = data.concepts.length;
  autoTable(doc, {
    ...tableStyles,
    startY: 132,
    head: [["Concepto", "Monto", "Descuento"]],
    body: [...data.concepts, data.total].map((r) => [r.concept, r.amount, r.discount]),
    willDrawPage: watermark,
    didParseCell: (hook: CellHookData) => {
      if (hook.section === "body" && hook.row.index === totalRowIndex) hook.cell.styles.fontStyle = "bold";
    },
  });

  const methods = data.methods.length > 0 ? data.methods : [{ method: "—", rate: "—", reference: "—" }];
  autoTable(doc, {
    ...tableStyles,
    startY: lastTableY(doc, 150),
    head: [["Método de Pago", "Tasa", "Referencia"]],
    body: methods.map((m) => [m.method, m.rate, m.reference]),
    willDrawPage: watermark,
  });

  let y = lastTableY(doc, 170) + 7;
  const noteStyle = () => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(60);
  };
  for (const note of [data.usdNote, data.discountReasons ? `Motivo del descuento: ${data.discountReasons}` : null]) {
    if (!note) continue;
    noteStyle();
    const lines = doc.splitTextToSize(note, TABLE_W) as string[];
    if (y + lines.length * 4.6 > FOOTER_TOP - 2) {
      doc.addPage();
      watermark();
      noteStyle();
      y = 25;
    }
    doc.text(lines, TABLE_X, y);
    y += lines.length * 4.6 + 1;
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    drawFooter(doc, data);
    if (data.voided) drawVoidStamp(doc);
  }
  return doc;
}

/** The PDF as base64 (no data-URL prefix), to attach it to the email. */
export function paymentReceiptPdfBase64(doc: jsPDF): string {
  const uri = doc.output("datauristring");
  return uri.slice(uri.indexOf(",") + 1);
}

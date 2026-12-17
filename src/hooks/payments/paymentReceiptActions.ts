import { triggerDownload } from "@/lib/export-utils";
import { invokeEdgeFunction } from "@/lib/invokeEdgeFunction";
import { toast } from "@/hooks/use-toast";
import { receiptEmailNotice, type ReceiptEmailResult } from "@/lib/paymentReceipt/receiptEmailNotice";
import { generatePaymentReceiptPdf, paymentReceiptPdfBase64 } from "@/lib/paymentReceipt/receiptPdf";
import { fetchPaymentReceipt } from "./fetchPaymentReceipt";

/** Builds the receipt of a payment and downloads it as `recibo_<factura>.pdf`. */
export async function downloadPaymentReceipt(paymentId: string): Promise<void> {
  const { data, logo } = await fetchPaymentReceipt(paymentId);
  const doc = generatePaymentReceiptPdf(data, logo);
  triggerDownload(doc.output("blob"), data.fileName);
}

interface SendReceiptResponse {
  emailSent?: boolean;
  reason?: string;
  recipients?: string[];
}

/**
 * Emails the receipt PDF of a payment to its family (account + representatives). The function
 * picks the recipients itself; the app only sends the PDF it built with the download's code.
 * Never throws: the payment is already saved, so a failed email is reported, not raised.
 */
export async function emailPaymentReceipt(paymentId: string): Promise<ReceiptEmailResult> {
  try {
    const { data, logo } = await fetchPaymentReceipt(paymentId);
    const pdfBase64 = paymentReceiptPdfBase64(generatePaymentReceiptPdf(data, logo));
    const res = await invokeEdgeFunction<SendReceiptResponse>(
      "send-payment-receipt",
      { payment_id: paymentId, pdf_base64: pdfBase64, file_name: data.fileName },
      "No se pudo enviar el recibo por correo",
    );
    if (res.emailSent) return { status: "sent", recipients: res.recipients ?? [] };
    if (res.reason === "no-email") return { status: "no-email" };
    return { status: "error", message: "No se pudo enviar el recibo por correo" };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : String(e) };
  }
}

/** Emails the receipt and tells the user, in a toast, who got it or why it did not go out. */
export async function emailPaymentReceiptWithNotice(paymentId: string): Promise<ReceiptEmailResult> {
  const result = await emailPaymentReceipt(paymentId);
  toast(receiptEmailNotice(result));
  return result;
}

/** Downloads the receipt; a failure (network, permissions) is shown in a toast, not thrown. */
export async function downloadPaymentReceiptWithNotice(paymentId: string): Promise<void> {
  try {
    await downloadPaymentReceipt(paymentId);
  } catch (e) {
    toast({
      title: "No se pudo generar el recibo",
      description: e instanceof Error ? e.message : String(e),
      variant: "destructive",
    });
  }
}

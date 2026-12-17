/** Outcome of emailing a payment receipt (see `emailPaymentReceipt`). */
export type ReceiptEmailResult =
  | { status: "sent"; recipients: string[] }
  | { status: "no-email" }
  | { status: "error"; message: string };

export interface ReceiptEmailNotice {
  title: string;
  description: string;
  variant?: "destructive";
}

/** The toast shown after trying to email a receipt: who got it, or why it did not go out. */
export function receiptEmailNotice(result: ReceiptEmailResult): ReceiptEmailNotice {
  if (result.status === "sent") {
    const to = result.recipients.join(", ");
    return { title: "Recibo enviado por correo", description: to ? `Se envió a ${to}.` : "Se envió a la familia." };
  }
  if (result.status === "no-email") {
    return {
      title: "Recibo no enviado",
      description: "La familia no tiene correo registrado. Agréguelo en Familias y reenvíelo desde el Reporte de Pagos.",
      variant: "destructive",
    };
  }
  return {
    title: "No se pudo enviar el recibo",
    description: `${result.message}. Puede reenviarlo desde el Reporte de Pagos.`,
    variant: "destructive",
  };
}

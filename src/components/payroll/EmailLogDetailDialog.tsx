import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Paperclip } from "lucide-react";
import { usePayrollEmailBody } from "@/hooks/payroll/usePayrollEmailLog";
import {
  EMAIL_KIND_LABELS,
  EMAIL_TRIGGER_LABELS,
  categoryLabel,
  formatBytes,
  formatLogDate,
  formatLogTime,
  type PayrollEmailLogRow,
} from "@/lib/payroll/emailLog";
import { EmailStatusBadge } from "./EmailStatusBadge";

/** Labels of the metadata keys the functions record; unknown keys show as they are. */
const METADATA_LABELS: Record<string, string> = {
  function: "Función",
  payment_kind: "Tipo de pago",
  currency: "Moneda",
  net_amount: "Neto",
  net_amount_ves: "Neto (VES)",
  payment_reference: "Referencia bancaria",
  payment_date: "Fecha del pago",
  tax_type: "Impuesto",
  voucher_number: "N° de comprobante",
  withheld_ves: "Monto retenido (VES)",
  document_number: "N° de factura",
  resend: "Reenvío",
  month_start: "Mes del reporte",
  payments_count: "Pagos del mes",
  total_ves: "Total del mes (VES)",
};

const metadataValue = (key: string, value: unknown): string => {
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (key === "tax_type") return value === "vat" ? "IVA" : value === "islr" ? "ISLR" : String(value);
  if (key === "payment_kind") return value === "invoice" ? "Factura de proveedor" : value === "payroll" ? "Sueldo" : String(value);
  if (typeof value === "number") return value.toLocaleString("es-VE", { maximumFractionDigits: 2 });
  return typeof value === "object" ? JSON.stringify(value) : String(value);
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 py-1 text-sm border-b last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-words min-w-0">{children || "—"}</span>
    </div>
  );
}

export function EmailLogDetailDialog({ row, onOpenChange }: { row: PayrollEmailLogRow | null; onOpenChange: (open: boolean) => void }) {
  const body = usePayrollEmailBody(row?.id ?? null);
  const metadata = Object.entries(row?.metadata ?? {});

  return (
    <Dialog open={!!row} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        {row && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2 pr-6">
                {EMAIL_KIND_LABELS[row.kind]} <EmailStatusBadge status={row.status} />
              </DialogTitle>
              <DialogDescription>{row.subject || "Sin asunto"}</DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold mb-1">Envío</h3>
                <Field label="Fecha y hora">{`${formatLogDate(row.created_at)} ${formatLogTime(row.created_at)}`}</Field>
                <Field label="Destinatario(s)">{row.recipients.join(", ")}</Field>
                {row.bcc.length > 0 && <Field label="Copia oculta">{row.bcc.join(", ")}</Field>}
                <Field label="Remitente">{row.sender}</Field>
                <Field label="Asunto">{row.subject}</Field>
                <Field label="Origen">{EMAIL_TRIGGER_LABELS[row.trigger]}</Field>
                <Field label="Enviado por">{row.sent_by_name ?? (row.trigger === "cron" ? "Sistema" : "")}</Field>
                {row.duration_ms != null && <Field label="Duración">{`${(row.duration_ms / 1000).toLocaleString("es-VE", { maximumFractionDigits: 2 })} s`}</Field>}
                {row.error && (
                  <Field label={row.status === "failed" ? "Error" : "Motivo"}>
                    <span className={row.status === "failed" ? "text-destructive" : ""}>{row.error}</span>
                  </Field>
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold mb-1">Datos</h3>
                <Field label="Beneficiario">{row.beneficiary_name}</Field>
                <Field label="Categoría">{categoryLabel(row.beneficiary_category)}</Field>
                <Field label="Referencia">{row.reference}</Field>
                <Field label="Adjuntos">
                  {row.attachments.length === 0 ? "—" : (
                    <span className="flex flex-col gap-1">
                      {row.attachments.map((a) => (
                        <span key={a.filename} className="inline-flex items-center gap-1">
                          <Paperclip className="h-3.5 w-3.5" />{a.filename} <Badge variant="outline">{formatBytes(a.size_bytes)}</Badge>
                        </span>
                      ))}
                    </span>
                  )}
                </Field>
                {metadata.map(([key, value]) => (
                  <Field key={key} label={METADATA_LABELS[key] ?? key}>{metadataValue(key, value)}</Field>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold mb-1">Mensaje</h3>
              {body.isLoading ? (
                <Skeleton className="h-64 w-full" />
              ) : body.data ? (
                // sandbox without allow-scripts: the stored HTML is shown, never run.
                <iframe title="Mensaje enviado" sandbox="" srcDoc={body.data} className="w-full h-[28rem] rounded-md border bg-white" />
              ) : (
                <p className="text-sm text-muted-foreground">
                  {row.status === "skipped" ? "No se envió ningún mensaje." : "El mensaje no está disponible."}
                </p>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

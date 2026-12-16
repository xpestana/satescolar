import { Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PaidEditFieldsProps {
  idPrefix: string;
  reference: string;
  date: string;
  today: string;
  onReference: (value: string) => void;
  onDate: (value: string) => void;
  /** Supplier payments: their vouchers keep the numbers typed below. */
  withVouchers?: boolean;
}

/** Reference and date of a payment that is already paid, editable along with the rest. */
export function PaidEditFields({ idPrefix, reference, date, today, onReference, onDate, withVouchers }: PaidEditFieldsProps) {
  return (
    <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950">
      <p className="flex gap-2 text-xs text-amber-900 dark:text-amber-100">
        <Info className="h-4 w-4 shrink-0" />
        <span>
          Este pago ya está pagado y seguirá pagado con lo que guarde aquí. Se recalcula con los porcentajes vigentes en
          la fecha del pago.{withVouchers ? " Sus comprobantes conservan los números de abajo; si los cambia, cambian." : ""} El
          recibo no se envía de nuevo por correo.
        </span>
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-reference`} className="text-xs">Referencia del pago *</Label>
          <Input
            id={`${idPrefix}-reference`}
            maxLength={100}
            value={reference}
            onChange={(e) => onReference(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-date`} className="text-xs">Fecha del pago *</Label>
          <Input id={`${idPrefix}-date`} type="date" max={today} value={date} onChange={(e) => onDate(e.target.value)} />
        </div>
      </div>
    </div>
  );
}

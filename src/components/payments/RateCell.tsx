import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatRate } from "@/lib/displayCurrency";

interface RateCellProps {
  rate: number | null;
  estimated?: boolean;
  className?: string;
}

/** The BCV rate an operation was converted at; marks the calculated ones of old invoices. */
export function RateCell({ rate, estimated = false, className }: RateCellProps) {
  if (rate === null) {
    return (
      <span className={className ?? "text-muted-foreground"} title="Factura antigua: no guardó su tasa">
        sin tasa
      </span>
    );
  }
  if (!estimated) return <span className={className}>{formatRate(rate)}</span>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={className ?? "underline decoration-dotted cursor-help"}>{formatRate(rate)}*</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-xs">
        Factura anterior a guardar la tasa: se calculó con los bolívares cobrados y el monto en dólares de sus cuotas.
      </TooltipContent>
    </Tooltip>
  );
}

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useDisplayCurrency } from "@/hooks/payments/useDisplayCurrency";
import type { DisplayCurrency } from "@/lib/displayCurrency";
import { cn } from "@/lib/utils";

interface CurrencySwitchProps {
  schoolId: string | null | undefined;
  className?: string;
  /** "header" sits on the blue page header. */
  variant?: "header" | "default";
}

/**
 * USD | Bs switch for the payment screens. COP is not offered: the BCV does not publish it, so
 * there is no real rate to convert with.
 */
export function CurrencySwitch({ schoolId, className, variant = "default" }: CurrencySwitchProps) {
  const [currency, setCurrency] = useDisplayCurrency(schoolId);
  const onHeader = variant === "header";
  return (
    <ToggleGroup
      type="single"
      size="sm"
      value={currency}
      onValueChange={(v) => v && setCurrency(v as DisplayCurrency)}
      aria-label="Moneda de los montos"
      className={cn(
        "rounded-md p-0.5 gap-0.5",
        onHeader ? "bg-white/15" : "border bg-muted/40",
        className,
      )}
    >
      {(["USD", "VES"] as const).map((c) => (
        <ToggleGroupItem
          key={c}
          value={c}
          aria-label={c === "USD" ? "Ver en dólares" : "Ver en bolívares"}
          className={cn(
            "h-7 px-3 text-xs font-semibold",
            onHeader
              ? "text-white/80 hover:bg-white/20 hover:text-white data-[state=on]:bg-white data-[state=on]:text-primary"
              : "data-[state=on]:bg-background data-[state=on]:shadow-sm",
          )}
        >
          {c === "USD" ? "USD" : "Bs"}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

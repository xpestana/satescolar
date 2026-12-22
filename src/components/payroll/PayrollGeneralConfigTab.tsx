import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { usePayrollSettings } from "@/hooks/payroll/usePayrollSettings";
import { PayrollGuide } from "@/components/payroll/PayrollGuide";
import { generalConfigGuide } from "@/components/payroll/payrollGuides";
import type { PayrollRounding } from "@/lib/payroll/types";

const OPTIONS: { value: PayrollRounding; title: string; detail: string; example: string }[] = [
  {
    value: "line",
    title: "Cada línea",
    detail: "Cada concepto se redondea a 2 decimales en bolívares y el neto es la suma de esas líneas.",
    example: "SSO 16,88 + LPH 3,66 = 20,54 Bs de deducciones.",
  },
  {
    value: "net",
    title: "Solo el neto",
    detail:
      "Las líneas guardan sus bolívares con todos los decimales y solo se redondea el total, como en una hoja de cálculo. El recibo muestra cada línea con 2 decimales.",
    example: "SSO 16,875 + LPH 3,65625 = 20,53 Bs de deducciones.",
  },
];

/** Settings tab: how the school rounds bolívares in salary payments. */
export function PayrollGeneralConfigTab({ schoolId }: { schoolId: string }) {
  const { toast } = useToast();
  const { rounding, isLoading, setRounding } = usePayrollSettings(schoolId);

  const choose = (value: string) => {
    if (value === rounding) return;
    setRounding.mutate(value as PayrollRounding, {
      onSuccess: () =>
        toast({ title: "Redondeo guardado", description: "Aplica a los pagos que se registren, editen o recalculen desde ahora." }),
      onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
    });
  };

  return (
    <div className="space-y-4">
      <PayrollGuide guide={generalConfigGuide()} className="mb-0" />
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            Redondeo de los bolívares
            {setRounding.isPending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          </CardTitle>
          <CardDescription>Cómo calcula el colegio el neto de cada sueldo. Los pagos ya registrados no cambian.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Cargando...</p>
          ) : (
            <RadioGroup value={rounding} onValueChange={choose} disabled={setRounding.isPending} className="gap-3">
              {OPTIONS.map((o) => (
                <Label
                  key={o.value}
                  htmlFor={`rounding-${o.value}`}
                  className="flex cursor-pointer items-start gap-3 rounded-md border p-3 font-normal has-[[data-state=checked]]:border-primary"
                >
                  <RadioGroupItem id={`rounding-${o.value}`} value={o.value} className="mt-0.5" />
                  <span className="space-y-1">
                    <span className="block text-sm font-medium">{o.title}</span>
                    <span className="block text-xs text-muted-foreground">{o.detail}</span>
                    <span className="block text-xs text-muted-foreground">Ejemplo: {o.example}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

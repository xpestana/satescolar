import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/forms/SearchableSelect";
import { useSchoolFamilyOptions } from "@/hooks/useSchoolFamilyOptions";
import type { FamilyMemberKind } from "@/lib/families/moveFamilyMember";

interface FamilyTransferCardProps {
  schoolId: string | null | undefined;
  memberKind: FamilyMemberKind;
  currentFamilyId: string;
  value: string;
  onChange: (familyId: string) => void;
  disabled?: boolean;
}

const COPY: Record<FamilyMemberKind, { noun: string; effect: string }> = {
  student: {
    noun: "el estudiante",
    effect:
      "Pasará a verse en la cuenta de la nueva familia con sus inscripciones, notas, plan de pago, saldos y pagos individuales. Los pagos hechos como familia y el saldo a favor se quedan en la familia actual.",
  },
  representative: {
    noun: "el representante",
    effect:
      "Será representante principal de la nueva familia solo si esa familia no tiene uno. Si era el principal de la familia actual, el representante más antiguo que quede pasará a serlo.",
  },
};

/** "Familia" picker shown when editing a student or representative, to fix a wrong family. */
export function FamilyTransferCard({
  schoolId,
  memberKind,
  currentFamilyId,
  value,
  onChange,
  disabled,
}: FamilyTransferCardProps) {
  const { data: options = [], isLoading, isError } = useSchoolFamilyOptions(schoolId);
  const copy = COPY[memberKind];
  const selectOptions = options.map((o) => ({
    value: o.familyId,
    label: o.familyId === currentFamilyId ? `${o.label} (actual)` : o.label,
  }));
  const target = value !== currentFamilyId ? options.find((o) => o.familyId === value) : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Familia</CardTitle>
        <CardDescription>
          Si {copy.noun} se registró en la familia equivocada, elija la familia correcta. El cambio se
          aplica al guardar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <Label htmlFor="family-transfer">Familia (correo — apellidos)</Label>
          <SearchableSelect
            id="family-transfer"
            value={value}
            options={selectOptions}
            onChange={onChange}
            placeholder={isLoading ? "Cargando familias..." : "Seleccione una familia"}
            searchPlaceholder="Buscar por correo o apellidos..."
            disabled={disabled || isLoading}
          />
          {isError && (
            <p className="text-sm text-destructive">No se pudieron cargar las familias del colegio.</p>
          )}
        </div>
        {target && (
          <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Al guardar, {copy.noun} pasará a la familia <strong>{target.label}</strong>. {copy.effect}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

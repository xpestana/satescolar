import { Lightbulb } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  type CertificateInnovation,
  type CertificateYearLevel,
  type GradeCertificateDocument,
  DEFAULT_EVALUATION_TYPE,
  isGradeOutOfRange,
  padTwoDigits,
  updateYearRecord,
} from "@/lib/grade-certificate";
import { gradeInWords } from "@/lib/grade-in-words";
import { PLANILLA_EMPTY } from "@/lib/resumen-final-text";
import { CERTIFICATE_CELL_INPUT, CertificateTextInput } from "./CertificateTextInput";
import { InstitutionSelect } from "./InstitutionSelect";
import { LiteralSelect } from "./LiteralSelect";

interface Year31060ExtrasEditorProps {
  document: GradeCertificateDocument;
  updateDraft: (update: (draft: GradeCertificateDocument) => GradeCertificateDocument) => void;
}

const digitsOnly = (value: string) => value.replace(/\D/g, "");
const CENTERED_CELL = cn(CERTIFICATE_CELL_INPUT, "text-center tabular-nums placeholder:text-muted-foreground/60");

/**
 * Formato 31060: componente de formación científica, tecnológica y productiva. Innovación
 * Tecnológica y Productiva lleva nota por año; Orientación Vocacional, literal por año (el mismo
 * literal que la 31059 imprime como Orientación y Convivencia).
 */
export function Year31060ExtrasEditor({ document, updateDraft }: Year31060ExtrasEditorProps) {
  const patchInnovation = (yearLevel: CertificateYearLevel, changes: Partial<CertificateInnovation>) =>
    updateDraft((draft) =>
      updateYearRecord(draft, yearLevel, (year) => {
        const innovation = { ...year.innovation, ...changes };
        // Typing a grade fills the T-E with its default; the school can still change it.
        if (changes.grade && !year.innovation.evaluationType) innovation.evaluationType = DEFAULT_EVALUATION_TYPE;
        return { ...year, innovation };
      }));
  const patchOrientation = (yearLevel: CertificateYearLevel, orientationLiteral: string) =>
    updateDraft((draft) => updateYearRecord(draft, yearLevel, (year) => ({ ...year, orientationLiteral })));

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Lightbulb className="h-4 w-4" />
          Innovación Tecnológica y Productiva · Orientación Vocacional
        </CardTitle>
        <CardDescription>
          Componente de formación científica, tecnológica y productiva (31060). Al sincronizar eliges si la
          innovación sale de la materia de Innovación o del GCRP. Lo que quede vacío sale con asteriscos.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-lg border overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium w-16">Año</th>
                <th className="px-1 py-2 font-medium w-16">Nota</th>
                <th className="px-2 py-2 text-left font-medium w-32">En letras</th>
                <th className="px-1 py-2 font-medium w-14" title="Tipo de evaluación">T-E</th>
                <th className="px-1 py-2 font-medium w-14">Mes</th>
                <th className="px-1 py-2 font-medium w-20">Año</th>
                <th className="px-1 py-2 font-medium w-24">Institución</th>
                <th className="px-2 py-2 font-medium w-40">Orientación Vocacional</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {document.yearRecords.map((year) => {
                const { innovation, yearLevel } = year;
                const outOfRange = isGradeOutOfRange(innovation.grade);
                return (
                  <tr key={yearLevel} className="hover:bg-muted/20 transition-colors">
                    <td className="px-3 py-1 font-medium tabular-nums">{yearLevel}°</td>
                    <td className="px-1 py-1">
                      <CertificateTextInput
                        value={innovation.grade}
                        onValueChange={(grade) => patchInnovation(yearLevel, { grade })}
                        normalize={(v) => padTwoDigits(v).toUpperCase()}
                        maxLength={2}
                        inputMode="numeric"
                        placeholder={PLANILLA_EMPTY.nota}
                        aria-label={`Nota de Innovación Tecnológica de ${yearLevel}° año`}
                        aria-invalid={outOfRange}
                        title={outOfRange ? "La nota va de 01 a 20" : undefined}
                        className={cn(CENTERED_CELL, "font-semibold", outOfRange && "text-destructive ring-1 ring-destructive")}
                      />
                    </td>
                    <td className="px-2 py-1 text-xs text-muted-foreground">
                      {gradeInWords(innovation.grade) || <span className="text-muted-foreground/60">{PLANILLA_EMPTY.nota}</span>}
                    </td>
                    <td className="px-1 py-1">
                      <CertificateTextInput
                        value={innovation.evaluationType}
                        onValueChange={(evaluationType) => patchInnovation(yearLevel, { evaluationType })}
                        maxLength={2}
                        placeholder={PLANILLA_EMPTY.nota}
                        aria-label={`Tipo de evaluación de Innovación de ${yearLevel}° año`}
                        className={CENTERED_CELL}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <CertificateTextInput
                        value={innovation.month}
                        onValueChange={(month) => patchInnovation(yearLevel, { month: digitsOnly(month) })}
                        normalize={padTwoDigits}
                        maxLength={2}
                        inputMode="numeric"
                        placeholder={PLANILLA_EMPTY.mes}
                        aria-label={`Mes de Innovación de ${yearLevel}° año`}
                        className={CENTERED_CELL}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <CertificateTextInput
                        value={innovation.year}
                        onValueChange={(value) => patchInnovation(yearLevel, { year: digitsOnly(value) })}
                        maxLength={4}
                        inputMode="numeric"
                        placeholder={PLANILLA_EMPTY.anio}
                        aria-label={`Año de Innovación de ${yearLevel}° año`}
                        className={CENTERED_CELL}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <InstitutionSelect
                        institutions={document.institutions}
                        value={innovation.institutionId}
                        onChange={(institutionId) => patchInnovation(yearLevel, { institutionId })}
                        aria-label={`Institución de Innovación de ${yearLevel}° año`}
                        className="border-0 shadow-none bg-transparent focus:ring-1 focus:ring-offset-0"
                      />
                    </td>
                    <td className="px-2 py-1">
                      <LiteralSelect
                        value={year.orientationLiteral}
                        onChange={(literal) => patchOrientation(yearLevel, literal)}
                        aria-label={`Literal de Orientación Vocacional de ${yearLevel}° año`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

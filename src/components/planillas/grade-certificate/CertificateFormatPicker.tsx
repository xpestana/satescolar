import { FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { CERTIFICATE_FORMATS, type CertificateFormat } from "@/lib/grade-certificate";
import { CERTIFICATE_FORMAT_INFO } from "@/lib/grade-certificate-formats";

interface CertificateFormatPickerProps {
  value: CertificateFormat;
  onChange: (format: CertificateFormat) => void;
}

/**
 * 31059 / 31060. The notes are the same for both: the format only changes how the certificate is
 * printed and which extra blocks the editor shows, like the Resumen Final.
 */
export function CertificateFormatPicker({ value, onChange }: CertificateFormatPickerProps) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <div>
            <p className="text-sm font-semibold leading-tight">Formato de la certificación</p>
            <p className="text-xs text-muted-foreground">Las notas son las mismas; solo cambia el formato que se imprime.</p>
          </div>
        </div>
        <RadioGroup
          value={value}
          onValueChange={(next) => onChange(next as CertificateFormat)}
          className="flex gap-3"
          aria-label="Formato de la certificación"
        >
          {CERTIFICATE_FORMATS.map((format) => (
            <Label
              key={format}
              htmlFor={`certificate-format-${format}`}
              className={cn(
                "flex items-center gap-2.5 rounded-lg border px-4 py-2.5 cursor-pointer transition-colors",
                value === format ? "border-primary bg-primary/5" : "hover:bg-muted/50",
              )}
            >
              <RadioGroupItem value={format} id={`certificate-format-${format}`} />
              <span className="font-medium">{format}</span>
              <span className="text-xs text-muted-foreground">({CERTIFICATE_FORMAT_INFO[format].label})</span>
            </Label>
          ))}
        </RadioGroup>
      </CardContent>
    </Card>
  );
}

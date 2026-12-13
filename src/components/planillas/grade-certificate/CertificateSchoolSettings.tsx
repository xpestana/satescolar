import { useEffect, useState } from "react";
import { ChevronDown, Loader2, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { usePlanillasConfig } from "@/hooks/usePlanillasConfig";
import {
  type CertificateFormat,
  type GradeCertificateSchoolConfig,
  CERTIFICATE_FORMATS,
  toCertificateText,
} from "@/lib/grade-certificate";
import { CERTIFICATE_FORMAT_INFO } from "@/lib/grade-certificate-formats";
import { CertificateTextInput } from "./CertificateTextInput";

type ConfigKey = keyof GradeCertificateSchoolConfig;
type FieldDef = { key: ConfigKey; label: string; placeholder: string };

const COMMON_FIELDS: FieldDef[] = [
  { key: "cdcee", label: "CDCEE (31059)", placeholder: "Ej. MONAGAS" },
  { key: "issue_place", label: "Lugar de expedición", placeholder: "Ej. MONAGAS" },
  { key: "cdcee_director_name", label: "Director(a) del CDCEE / Zona Educativa", placeholder: "Apellidos y nombres" },
  { key: "cdcee_director_document", label: "Cédula del director(a) del CDCEE / Zona Educativa", placeholder: "Ej. V 10.000.000" },
];

/** Título y plan de estudio de cada formato; vacíos = los del formato. */
const FORMAT_FIELDS: Record<CertificateFormat, { title: ConfigKey; planName: ConfigKey }> = {
  "31059": { title: "title_31059", planName: "plan_name_31059" },
  "31060": { title: "title_31060", planName: "plan_name_31060" },
};

const ALL_KEYS: ConfigKey[] = [
  ...COMMON_FIELDS.map((f) => f.key),
  ...CERTIFICATE_FORMATS.flatMap((format) => [FORMAT_FIELDS[format].title, FORMAT_FIELDS[format].planName]),
];

interface CertificateSchoolSettingsProps {
  /** Format picked in the tab: its sheet of título y plan opens first. */
  format: CertificateFormat;
}

/**
 * Datos de la certificación that are the same for every student. They are saved once per school
 * and only this planilla uses them; Planillas → Datos comunes (and the Resumen Final) stay untouched.
 */
export function CertificateSchoolSettings({ format }: CertificateSchoolSettingsProps) {
  const { gradeCertificateConfig, schoolHeader, saveGradeCertificateConfig, isLoading } = usePlanillasConfig();
  const [form, setForm] = useState(gradeCertificateConfig);
  const [open, setOpen] = useState(false);
  const [formatTab, setFormatTab] = useState<string>(format);

  useEffect(() => { setForm(gradeCertificateConfig); }, [gradeCertificateConfig]);
  useEffect(() => { setFormatTab(format); }, [format]);

  // CDCEE and place of issue fall back to the entidad federal of Datos comunes when left empty.
  const fallback = toCertificateText(schoolHeader.entidad_federal);
  const zone = toCertificateText(schoolHeader.zona_educativa);
  const summary = [
    format === "31060"
      ? `Zona Educativa: ${zone || "sin definir"}`
      : `CDCEE: ${gradeCertificateConfig.cdcee || fallback || "sin definir"}`,
    `Expedición: ${gradeCertificateConfig.issue_place || fallback || "sin definir"}`,
  ].join(" · ");

  const isDirty = ALL_KEYS.some((key) => form[key] !== gradeCertificateConfig[key]);
  const setField = (key: ConfigKey) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = () =>
    saveGradeCertificateConfig.mutate(form, {
      onSuccess: () => toast.success("Datos de la certificación guardados"),
      onError: (e: Error) => toast.error(e.message || "Error al guardar"),
    });

  const field = ({ key, label, placeholder }: FieldDef) => (
    <div key={key} className="space-y-1.5">
      <Label htmlFor={`certificate-${key}`}>{label}</Label>
      <CertificateTextInput
        id={`certificate-${key}`}
        value={form[key]}
        onValueChange={setField(key)}
        placeholder={placeholder}
      />
    </div>
  );

  return (
    <Card>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer select-none py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <CardTitle className="text-base flex items-center gap-2">
                  <Settings2 className="h-4 w-4" />
                  Datos de la certificación
                </CardTitle>
                <CardDescription className="truncate">
                  {isLoading ? "Cargando…" : `Se llenan una vez para todo el colegio. ${summary}`}
                </CardDescription>
              </div>
              <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="space-y-5">
            <Tabs value={formatTab} onValueChange={setFormatTab}>
              <TabsList>
                {CERTIFICATE_FORMATS.map((code) => (
                  <TabsTrigger key={code} value={code}>Cabecera {code}</TabsTrigger>
                ))}
              </TabsList>
              {CERTIFICATE_FORMATS.map((code) => {
                const info = CERTIFICATE_FORMAT_INFO[code];
                return (
                  <TabsContent key={code} value={code} className="mt-3 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {field({ key: FORMAT_FIELDS[code].title, label: `Título (${code})`, placeholder: info.defaultTitle })}
                      {field({ key: FORMAT_FIELDS[code].planName, label: `Plan de estudio (${code})`, placeholder: info.defaultPlanName })}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Si los dejas vacíos se usa lo que se ve en gris. Son solo de la Certificación de Notas {code};
                      el Resumen Final usa su propia configuración.
                      {code === "31060" && (
                        <> La Zona Educativa sale de Configuraciones › Datos comunes{zone ? ` (${zone})` : " (aún sin definir)"}.</>
                      )}
                    </p>
                  </TabsContent>
                );
              })}
            </Tabs>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {COMMON_FIELDS.map(field)}
            </div>
            <p className="text-xs text-muted-foreground">
              Si dejas vacío el CDCEE o el lugar de expedición se usa la entidad federal de Datos comunes
              {fallback ? ` (${fallback})` : ""}. El director(a) va en la sección VIII: del CDCEE en la 31059 y de la
              Zona Educativa en la 31060.
            </p>
            <Button onClick={handleSave} disabled={!isDirty || saveGradeCertificateConfig.isPending}>
              {saveGradeCertificateConfig.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Guardar
            </Button>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

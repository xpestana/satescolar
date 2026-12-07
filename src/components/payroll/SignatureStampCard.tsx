import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Eye, Loader2, Trash2, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { usePayrollTaxConfig } from "@/hooks/payroll/usePayrollTaxConfig";
import { useSchoolFiscalData } from "@/hooks/payroll/useSchoolFiscalData";
import { resolveImageToPngDataUrl } from "@/lib/image-resolve";
import { uploadToS3 } from "@/lib/s3-upload";
import { sampleIslrVoucher } from "@/lib/payroll/withholdings/sampleVoucher";
import { generateWithholdingVoucherPdf } from "@/lib/payroll/withholdings/generateWithholdingPdf";
import { prepareSignatureStampImage } from "@/lib/payroll/withholdings/prepareSignatureStampImage";

// Checkerboard behind the preview, so the transparent background is visible.
const CHECKERBOARD = {
  backgroundImage:
    "linear-gradient(45deg,#e5e7eb 25%,transparent 25%),linear-gradient(-45deg,#e5e7eb 25%,transparent 25%)," +
    "linear-gradient(45deg,transparent 75%,#e5e7eb 75%),linear-gradient(-45deg,transparent 75%,#e5e7eb 75%)",
  backgroundSize: "16px 16px",
  backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
};

/** Settings card: the signature and stamp image printed on the IVA and ISLR vouchers. */
export function SignatureStampCard({ schoolId }: { schoolId: string }) {
  const { toast } = useToast();
  const { settings, updateSettings } = usePayrollTaxConfig(schoolId);
  const { data: fiscal } = useSchoolFiscalData(schoolId);
  const inputRef = useRef<HTMLInputElement>(null);
  const [removeBackground, setRemoveBackground] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const url = settings?.signature_stamp_url ?? "";

  const showError = (e: unknown) =>
    toast({ title: "Error", description: e instanceof Error ? e.message : String(e), variant: "destructive" });

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const image = await prepareSignatureStampImage(file, removeBackground);
      const result = await uploadToS3({
        file: image,
        folder: "assets",
        schoolId,
        fileName: `firma-sello-retenciones-${Date.now()}.png`,
      });
      await updateSettings.mutateAsync({ signature_stamp_url: result.publicUrl });
      toast({ title: "Firma y sello guardados", description: "Saldrán impresos en los comprobantes." });
    } catch (e) {
      showError(e);
    } finally {
      setUploading(false);
    }
  };

  const remove = () =>
    updateSettings.mutate(
      { signature_stamp_url: null },
      { onSuccess: () => toast({ title: "Firma y sello quitados" }), onError: showError }
    );

  const preview = async () => {
    setPreviewing(true);
    try {
      const image = await resolveImageToPngDataUrl(url);
      if (!image) throw new Error("No se pudo cargar la imagen");
      const doc = generateWithholdingVoucherPdf(sampleIslrVoucher(fiscal), { signatureStamp: image });
      window.open(doc.output("bloburl").toString(), "_blank");
    } catch (e) {
      showError(e);
    } finally {
      setPreviewing(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Firma y sello en los comprobantes</CardTitle>
        <CardDescription>
          Opcional. Si sube la imagen, los comprobantes de IVA e ISLR salen con la firma y el sello del agente de
          retención ya impresos. Puede ser una foto de la firma y el sello sobre una hoja en blanco.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {url ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="h-32 w-56 rounded border flex items-center justify-center overflow-hidden" style={CHECKERBOARD}>
              <img src={url} alt="Firma y sello del agente de retención" className="max-h-full max-w-full object-contain" />
            </div>
            <div className="flex flex-col gap-2">
              <Button variant="outline" size="sm" onClick={preview} disabled={previewing}>
                {previewing ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Eye className="h-4 w-4 mr-1" />}
                Ver comprobante de ejemplo
              </Button>
              <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
                Cambiar imagen
              </Button>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={remove} disabled={updateSettings.isPending}>
                <Trash2 className="h-4 w-4 mr-1" />Quitar
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
            Subir imagen
          </Button>
        )}
        <div className="flex items-center gap-2">
          <Checkbox id="remove-background" checked={removeBackground} onCheckedChange={(v) => setRemoveBackground(v === true)} />
          <Label htmlFor="remove-background" className="text-sm font-normal">
            Quitar el fondo de la hoja (déjelo marcado si es una foto o un escaneo)
          </Label>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = "";
          }}
        />
      </CardContent>
    </Card>
  );
}

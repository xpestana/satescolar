import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  familyWelcomeEmailSettingKey,
  useFamilyWelcomeEmailSetting,
} from "@/hooks/useFamilyWelcomeEmailSetting";
import { invokeEdgeFunction } from "@/lib/invokeEdgeFunction";
import { createFamilyNotice, type CreateFamilyResult } from "@/lib/families/createFamilyNotice";

interface AddFamilyModalProps {
  open: boolean;
  onClose: () => void;
  schoolId: string;
}

interface CreateFamilyInput {
  email: string;
  sendWelcomeEmail: boolean;
}

export function AddFamilyModal({ open, onClose, schoolId }: AddFamilyModalProps) {
  const [email, setEmail] = useState("");
  const { data: savedSendWelcome = true, isLoading: settingLoading } = useFamilyWelcomeEmailSetting(schoolId);
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(savedSendWelcome);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Each time the modal opens it starts from the school's saved choice.
  useEffect(() => {
    if (open) setSendWelcomeEmail(savedSendWelcome);
  }, [open, savedSendWelcome]);

  const createFamilyMutation = useMutation({
    mutationFn: async ({ email, sendWelcomeEmail }: CreateFamilyInput) => {
      return invokeEdgeFunction<CreateFamilyResult>(
        "create-family",
        { email, send_welcome_email: sendWelcomeEmail },
        "No se pudo crear la familia",
      );
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["families"] });
      queryClient.invalidateQueries({ queryKey: familyWelcomeEmailSettingKey(schoolId) });
      toast(createFamilyNotice(data));
      handleClose();
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "No se pudo crear la familia",
      });
    },
  });

  const handleClose = () => {
    setEmail("");
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "El correo electrónico es requerido",
      });
      return;
    }
    createFamilyMutation.mutate({ email: email.trim(), sendWelcomeEmail });
  };

  const isPending = createFamilyMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="bg-primary -m-6 mb-0 p-6 rounded-t-lg">
          <DialogTitle className="text-primary-foreground">Agregar Familia</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="email">Correo electrónico</Label>
            <Input
              id="email"
              type="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="flex items-start gap-3 rounded-md border p-3">
            <Checkbox
              id="send-welcome-email"
              checked={sendWelcomeEmail}
              onCheckedChange={(checked) => setSendWelcomeEmail(checked === true)}
              disabled={isPending || settingLoading}
              className="mt-0.5"
            />
            <div className="space-y-1">
              <Label htmlFor="send-welcome-email" className="cursor-pointer">
                Enviar correo de bienvenida
              </Label>
              <p className="text-xs text-muted-foreground">
                {sendWelcomeEmail
                  ? "La familia recibirá su usuario y contraseña por correo."
                  : "No se enviará el correo. La contraseña se mostrará al guardar. Esta opción se mantiene para las próximas familias hasta que la vuelva a activar."}
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={handleClose}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="ghost"
              // Wait for the saved choice so a quick submit does not overwrite it.
              disabled={isPending || settingLoading}
              className="text-primary hover:text-primary"
            >
              {isPending ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

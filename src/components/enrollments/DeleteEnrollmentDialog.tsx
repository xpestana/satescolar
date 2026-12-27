import type { MouseEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { enrollmentStudentName } from "@/lib/enrollments/listColumns";
import { gradeLabel } from "@/lib/gradeLevels";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

interface DeleteEnrollmentDialogProps {
  /** Student whose enrollment is deleted; null keeps the dialog closed. */
  student: StudentWithEnrollment | null;
  yearRange: string | undefined;
  onClose: () => void;
}

/** Confirms and deletes the enrollment of a student in the year on screen. */
export function DeleteEnrollmentDialog({ student, yearRange, onClose }: DeleteEnrollmentDialogProps) {
  const queryClient = useQueryClient();
  const name = enrollmentStudentName(student?.form_data);

  const remove = useMutation({
    mutationFn: async (enrollmentId: string) => {
      const { error } = await supabase.from("enrollments").delete().eq("id", enrollmentId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`Inscripción de ${name} eliminada correctamente.`);
      queryClient.invalidateQueries({ queryKey: ["enrollment-students"] });
      onClose();
    },
    onError: (err) => {
      console.error("Error deleting enrollment:", err);
      toast.error("Error al eliminar la inscripción. Intente nuevamente.");
    },
  });

  const confirm = (event: MouseEvent) => {
    // The dialog stays open until the enrollment is deleted, so a failure can be retried
    event.preventDefault();
    if (student?.enrollmentId) remove.mutate(student.enrollmentId);
  };

  return (
    <AlertDialog open={!!student} onOpenChange={(open) => !open && !remove.isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar inscripción?</AlertDialogTitle>
          <AlertDialogDescription>
            Estás a punto de eliminar la inscripción de{" "}
            <span className="font-semibold text-foreground">{name}</span>
            {student?.enrollmentGradeLevel && (
              <>
                {" "}en{" "}
                <span className="font-semibold text-foreground">
                  {gradeLabel(student.enrollmentGradeLevel)}
                  {student.enrollmentSection ? ` / ${student.enrollmentSection}` : ""}
                </span>
              </>
            )}
            {" "}del año escolar <span className="font-semibold text-foreground">{yearRange}</span>.
            Esta acción no se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={confirm}
            disabled={remove.isPending}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {remove.isPending ? "Eliminando..." : "Sí, eliminar inscripción"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

import {
  ClipboardCheck, FileDown, GraduationCap, MoreHorizontal, Trash2, UserPen, Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

export interface EnrollmentRowHandlers {
  onEnroll: (student: StudentWithEnrollment) => void;
  onDelete: (student: StudentWithEnrollment) => void;
  onDownloadPlanilla: (student: StudentWithEnrollment) => void;
}

interface EnrollmentRowActionsProps {
  student: StudentWithEnrollment;
  representativeId: string | undefined;
  handlers: EnrollmentRowHandlers;
}

/** Enroll button and "more" menu of a student. */
export function EnrollmentRowActions({ student, representativeId, handlers }: EnrollmentRowActionsProps) {
  const familyUrl = `/registros/familias/${student.family_id}`;
  const goTo = (url: string) => () => { window.location.href = url; };

  return (
    <div className="flex items-center gap-1">
      <Button
        size="sm"
        variant={student.isEnrolled ? "outline" : "default"}
        onClick={() => handlers.onEnroll(student)}
        className="gap-1"
      >
        <ClipboardCheck className="h-4 w-4" />
        {student.isEnrolled ? "Cambiar" : "Inscribir"}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="Más acciones">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onClick={goTo(`${familyUrl}/estudiante/${student.id}/editar`)}>
            <GraduationCap className="h-4 w-4 mr-2" />
            Editar Estudiante
          </DropdownMenuItem>
          <DropdownMenuItem onClick={goTo(`${familyUrl}/editar`)}>
            <Users className="h-4 w-4 mr-2" />
            Editar Familia
          </DropdownMenuItem>
          {representativeId && (
            <DropdownMenuItem onClick={goTo(`${familyUrl}/representante/${representativeId}/editar`)}>
              <UserPen className="h-4 w-4 mr-2" />
              Editar Representante Principal
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => handlers.onDownloadPlanilla(student)}>
            <FileDown className="h-4 w-4 mr-2" />
            Descargar Planilla
          </DropdownMenuItem>
          {student.isEnrolled && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => handlers.onDelete(student)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Eliminar Inscripción
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

import { Edit, Eye, IdCard, Star, type LucideIcon } from "lucide-react";
import StudentGradeAccessToggle from "@/components/students/StudentGradeAccessToggle";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { SearchFormType } from "@/lib/advancedSearch/columns";
import type { SearchPerson } from "@/lib/advancedSearch/searchPage";
import { studentFullName } from "@/lib/studentName";

export interface SearchRowHandlers {
  onView: (person: SearchPerson) => void;
  onEdit: (person: SearchPerson) => void;
  onDownloadCarnet: (person: SearchPerson) => void;
  /** Students: access of the family to grades and report cards. */
  isGradeAccessBlocked: (studentId: string) => boolean;
  gradeAccessPending: boolean;
  onToggleGradeAccess: (studentId: string, blocked: boolean) => void;
  /** Representatives. */
  setPrimaryPending: boolean;
  onSetPrimary: (person: SearchPerson) => void;
}

function IconAction({ label, Icon, onClick }: { label: string; Icon: LucideIcon; onClick: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={label} onClick={onClick}>
          <Icon className="h-4 w-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

interface SearchRowActionsProps {
  person: SearchPerson;
  formType: SearchFormType;
  handlers: SearchRowHandlers;
}

/** Buttons at the start of each row: view, edit, ID card and the one of its tab. */
export function SearchRowActions({ person, formType, handlers }: SearchRowActionsProps) {
  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex items-center gap-0.5">
        <IconAction label="Ver" Icon={Eye} onClick={() => handlers.onView(person)} />
        <IconAction label="Editar" Icon={Edit} onClick={() => handlers.onEdit(person)} />
        <IconAction label="Descargar Carnet" Icon={IdCard} onClick={() => handlers.onDownloadCarnet(person)} />
        {formType === "student" && (
          <StudentGradeAccessToggle
            studentName={studentFullName(person.form_data)}
            isBlocked={handlers.isGradeAccessBlocked(person.id)}
            disabled={handlers.gradeAccessPending}
            onToggle={(blocked) => handlers.onToggleGradeAccess(person.id, blocked)}
          />
        )}
        {formType === "representative" && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={`h-8 w-8 ${person.is_primary ? "text-amber-500" : ""}`}
                onClick={() => handlers.onSetPrimary(person)}
                disabled={handlers.setPrimaryPending || person.is_primary}
                title={person.is_primary ? "Representante principal" : "Marcar como principal"}
              >
                <Star className={`h-4 w-4 ${person.is_primary ? "fill-amber-500" : ""}`} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{person.is_primary ? "Representante Principal" : "Marcar como Principal"}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );
}

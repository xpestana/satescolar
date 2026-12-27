import { closestCenter, DndContext } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { EnrollmentRowActions, type EnrollmentRowHandlers } from "@/components/enrollments/EnrollmentRowActions";
import { SortableColumnHead } from "@/components/tables/SortableColumnHead";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { EnrollmentListColumns } from "@/hooks/enrollments/useEnrollmentListColumns";
import type { useEnrollmentPageContext } from "@/hooks/enrollments/useEnrollmentPageContext";
import { useColumnDrag } from "@/hooks/useColumnDrag";
import { useGeoNames } from "@/hooks/useGeoNames";
import type { EnrollmentRowStatus } from "@/lib/enrollment-completeness";
import { enrollmentPlace, enrollmentStudentName, planillaCellText } from "@/lib/enrollments/listColumns";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

/** Row background for each state of the legend. */
const ROW_STATUS_CLASSES: Record<EnrollmentRowStatus, string> = {
  complete: "bg-green-50/60 hover:bg-green-100/60",
  action: "bg-amber-50/60 hover:bg-amber-100/60",
  pending: "bg-red-50/60 hover:bg-red-100/60",
};

function EnrollmentBadge({ student }: { student: StudentWithEnrollment }) {
  if (!student.isEnrolled) {
    return <Badge variant="outline" className="text-orange-600 border-orange-300 text-[10px]">Pendiente</Badge>;
  }
  return (
    <div className="flex flex-col items-center gap-0.5">
      <Badge className="bg-green-100 text-green-800 text-[10px] leading-tight px-2 py-1">
        Inscrito - {enrollmentPlace(student)}
      </Badge>
      {student.enrollmentType && <span className="text-[9px] text-muted-foreground">{student.enrollmentType}</span>}
    </div>
  );
}

function StudentPhoto({ student, name }: { student: StudentWithEnrollment; name: string }) {
  if (student.photo_url) {
    return <img src={student.photo_url} alt="" className="h-10 w-10 rounded-full object-cover" />;
  }
  return (
    <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-xs font-medium text-muted-foreground">
      {name.charAt(0)}
    </div>
  );
}

interface EnrollmentsTableProps {
  students: StudentWithEnrollment[];
  isLoading: boolean;
  isError: boolean;
  columns: EnrollmentListColumns;
  context: ReturnType<typeof useEnrollmentPageContext>;
  handlers: EnrollmentRowHandlers;
}

/** Page of the Inscripciones list; the columns of the planilla can be dragged to reorder them. */
export function EnrollmentsTable({ students, isLoading, isError, columns, context, handlers }: EnrollmentsTableProps) {
  const geoNames = useGeoNames();
  const { sensors, onDragEnd } = useColumnDrag(columns.moveColumn);
  const { isVisible, dynamicColumns } = columns;
  const { lookup, rowStatus } = context;

  const message = isLoading
    ? "Cargando..."
    : isError
      ? "No se pudo cargar la lista. Recargue la página."
      : students.length === 0
        ? "No hay estudiantes activos."
        : null;

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Acciones</TableHead>
            {isVisible("_estado") && <TableHead className="text-center">Estado inscripción</TableHead>}
            <TableHead>Foto</TableHead>
            {isVisible("_nombre") && <TableHead>Nombre</TableHead>}
            {isVisible("_cedula") && <TableHead>Cédula</TableHead>}
            {isVisible("_familia") && <TableHead>Familia</TableHead>}
            <SortableContext items={dynamicColumns.map((c) => c.key)} strategy={horizontalListSortingStrategy}>
              {dynamicColumns.map((col) => (
                <SortableColumnHead key={col.key} id={col.key} label={col.label} />
              ))}
            </SortableContext>
            {isVisible("_grado") && <TableHead>Grado</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {message && (
            <TableRow>
              {/* Wider than any set of columns: the cell spans the whole table */}
              <TableCell
                colSpan={7 + dynamicColumns.length}
                className={`text-center py-8 ${isError && !isLoading ? "text-destructive" : "text-muted-foreground"}`}
              >
                {message}
              </TableCell>
            </TableRow>
          )}
          {!message && students.map((student) => {
            const status = rowStatus(student);
            const name = enrollmentStudentName(student.form_data);
            return (
              <TableRow key={student.id} className={status ? ROW_STATUS_CLASSES[status] : ""}>
                <TableCell>
                  <EnrollmentRowActions
                    student={student}
                    representativeId={lookup.representatives.get(student.family_id)?.id}
                    handlers={handlers}
                  />
                </TableCell>
                {isVisible("_estado") && (
                  <TableCell className="text-center"><EnrollmentBadge student={student} /></TableCell>
                )}
                <TableCell><StudentPhoto student={student} name={name} /></TableCell>
                {isVisible("_nombre") && <TableCell className="font-medium">{name}</TableCell>}
                {isVisible("_cedula") && <TableCell>{student.document_id || "—"}</TableCell>}
                {isVisible("_familia") && <TableCell>{student.familyName}</TableCell>}
                {dynamicColumns.map((col) => (
                  <TableCell key={col.key} className="text-sm">
                    {planillaCellText(student, col.key, lookup, geoNames)}
                  </TableCell>
                ))}
                {isVisible("_grado") && (
                  <TableCell>{student.form_data?.nivel_grado || student.form_data?.grado || "—"}</TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </DndContext>
  );
}

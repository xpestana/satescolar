import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, UserPen, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { EnrollStudentSummary } from "@/components/enrollments/EnrollStudentSummary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useEnrollmentPlans } from "@/hooks/enrollments/useEnrollmentPlans";
import { useEnrollStudentData } from "@/hooks/enrollments/useEnrollStudentData";
import { useSaveEnrollment } from "@/hooks/enrollments/useSaveEnrollment";
import { todayCaracasIso } from "@/lib/dateUtils";
import { ENROLLMENT_TYPES, enrollmentSections, type SectionOption } from "@/lib/enrollments/gradeProgression";
import { gradeLabel, sectionDisplayName } from "@/lib/gradeLevels";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

const NO_PLAN = "none";

interface EnrollStudentModalProps {
  student: StudentWithEnrollment;
  activeYear: { id: string; year_range: string };
  sections: SectionOption[];
  schoolId: string;
  onClose: () => void;
}

/** Enrolls a student in a section of the school year, or changes the enrollment they have. */
export function EnrollStudentModal({ student, activeYear, sections, schoolId, onClose }: EnrollStudentModalProps) {
  const { options, suggestedId } = useMemo(
    () => enrollmentSections(sections, student.form_data?.nivel_grado),
    [sections, student.form_data],
  );
  const [sectionId, setSectionId] = useState(student.isEnrolled ? "" : suggestedId);
  const [enrollmentType, setEnrollmentType] = useState("");
  const [enrollmentDate, setEnrollmentDate] = useState(todayCaracasIso);
  const [observations, setObservations] = useState("");
  /** null until the user picks one: the student's current plan shows meanwhile. */
  const [pickedPlanId, setPickedPlanId] = useState<string | null>(null);

  const data = useEnrollStudentData(student, schoolId);
  const { hasPayments, plans, currentPlan, isReady: planReady } = useEnrollmentPlans(student.id, schoolId, activeYear.id);
  const planId = pickedPlanId ?? currentPlan?.plan_id ?? NO_PLAN;
  const save = useSaveEnrollment(student, schoolId, activeYear.id, currentPlan, onClose);

  const { data: existing } = useQuery({
    queryKey: ["existing-enrollment", student.id, activeYear.id, schoolId],
    enabled: student.isEnrolled,
    queryFn: async () => {
      const { data: enrollment, error } = await supabase
        .from("enrollments")
        .select("section_id, enrollment_type, enrollment_date, observations")
        .eq("student_id", student.id)
        .eq("school_year_id", activeYear.id)
        .eq("school_id", schoolId)
        .maybeSingle();
      if (error) throw error;
      return enrollment;
    },
  });

  useEffect(() => {
    if (!existing) return;
    setSectionId(existing.section_id || "");
    setEnrollmentType(existing.enrollment_type || "");
    setEnrollmentDate(existing.enrollment_date || todayCaracasIso());
    setObservations(existing.observations || "");
  }, [existing]);

  const section = sections.find((s) => s.id === sectionId);
  const editButtons = [
    { label: "Modificar Estudiante", Icon: GraduationCap, path: `estudiante/${student.id}/editar` },
    ...(data.primaryRepId
      ? [{ label: "Modificar Representante", Icon: UserPen, path: `representante/${data.primaryRepId}/editar` }]
      : []),
    { label: "Modificar Familia", Icon: Users, path: "editar" },
  ];

  const handleSave = () => {
    if (!section) return;
    save.mutate({
      section,
      enrollmentType,
      enrollmentDate,
      observations,
      planId: hasPayments && planId !== NO_PLAN ? planId : null,
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Inscribir Estudiante</DialogTitle>
        </DialogHeader>

        <EnrollStudentSummary student={student} data={data} />

        <div className="grid grid-cols-4 gap-3 my-2">
          <div>
            <Label className="text-sm font-medium">Año Escolar</Label>
            <div className="mt-1">
              <Badge variant="default" className="text-sm px-3 py-1">{activeYear.year_range}</Badge>
            </div>
          </div>

          <div>
            <Label className="text-sm font-medium" htmlFor="enrollment-date">Fecha de Inscripción</Label>
            <Input
              id="enrollment-date"
              type="date"
              value={enrollmentDate}
              onChange={(e) => setEnrollmentDate(e.target.value)}
              className="mt-1"
            />
          </div>

          <div>
            <Label className="text-sm font-medium">Sección *</Label>
            {options.length === 0 ? (
              <div className="mt-1 text-sm text-muted-foreground border rounded-md p-2 bg-muted/50">
                No hay secciones creadas.{" "}
                <Link
                  to="/school/configuraciones/anos-secciones"
                  className="text-primary underline hover:no-underline"
                  onClick={onClose}
                >
                  Agregar secciones
                </Link>
              </div>
            ) : (
              <Select value={sectionId} onValueChange={setSectionId}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Seleccionar sección..." />
                </SelectTrigger>
                <SelectContent>
                  {options.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {gradeLabel(s.grade_level)} - Sección {sectionDisplayName(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div>
            <Label className="text-sm font-medium">Tipo de Inscripción *</Label>
            <Select value={enrollmentType} onValueChange={setEnrollmentType}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Seleccione una opción..." />
              </SelectTrigger>
              <SelectContent>
                {ENROLLMENT_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>{type}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {hasPayments && (
            <div>
              <Label className="text-sm font-medium">Plan de Pago</Label>
              <Select value={planId} onValueChange={setPickedPlanId}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Sin plan por ahora..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_PLAN}>Sin plan por ahora</SelectItem>
                  {plans.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {data.hasObservations && (
          <div className="my-2">
            <Label className="text-sm font-medium" htmlFor="enrollment-observations">Observaciones</Label>
            <Textarea
              id="enrollment-observations"
              placeholder="Observaciones particulares del estudiante para este año escolar (opcional)"
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              className="mt-1 resize-none"
              rows={3}
            />
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <div className="flex flex-wrap gap-2">
            {editButtons.map(({ label, Icon, path }) => (
              <Button
                key={label}
                variant="secondary"
                size="sm"
                className="gap-1"
                onClick={() => { window.location.href = `/registros/familias/${student.family_id}/${path}`; }}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Button>
            ))}
            {data.completeness?.isComplete && (
              <Button
                onClick={handleSave}
                disabled={!section || !enrollmentType || !planReady || save.isPending}
              >
                {save.isPending ? "Inscribiendo..." : student.isEnrolled ? "Actualizar Inscripción" : "Inscribir"}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

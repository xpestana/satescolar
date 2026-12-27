import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import type { useEnrollStudentData } from "@/hooks/enrollments/useEnrollStudentData";
import { enrollmentStudentName } from "@/lib/enrollments/listColumns";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

interface EnrollStudentSummaryProps {
  student: StudentWithEnrollment;
  data: ReturnType<typeof useEnrollStudentData>;
}

/** Top of the enroll modal: who the student is and which data is missing to enroll them. */
export function EnrollStudentSummary({ student, data }: EnrollStudentSummaryProps) {
  const name = enrollmentStudentName(student.form_data);
  const missing = [
    { label: "Estudiante:", fields: data.missingStudent },
    { label: "Representante:", fields: data.missingRepresentative },
  ].filter((m) => m.fields);

  return (
    <>
      <div className="flex items-start gap-4 mb-2">
        {student.photo_url ? (
          <img src={student.photo_url} alt="" className="h-14 w-14 rounded-full object-cover border-2 border-primary flex-shrink-0" />
        ) : (
          <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center text-lg font-bold text-muted-foreground flex-shrink-0">
            {name.charAt(0)}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-semibold">{name}</p>
          <p className="text-xs text-muted-foreground">
            Cédula: {student.document_id || "—"} · Familia: {student.familyName}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-x-4 gap-y-1 mb-2">
        {data.summaryFields.map((field) => (
          <div key={field.name}>
            <p className="text-[11px] text-muted-foreground leading-tight">{field.label}</p>
            <p className="text-xs font-medium">{student.form_data?.[field.name] || "—"}</p>
          </div>
        ))}
      </div>

      <Separator />

      {missing.length > 0 && (
        <Alert className="my-4 border-orange-300 bg-orange-50 text-orange-800">
          <AlertTriangle className="h-4 w-4 text-orange-600" />
          <AlertDescription>
            <p className="font-medium mb-2">Faltan datos por completar antes de inscribir:</p>
            {missing.map((m) => (
              <div key={m.label} className="mb-1 text-xs">
                <span className="font-medium">{m.label}</span>
                <span className="ml-1">{m.fields}</span>
              </div>
            ))}
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}

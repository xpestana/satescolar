import { CheckCircle, ClipboardCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface EnrollmentStatsProps {
  total: number;
  enrolled: number;
  pending: number;
}

/** Counters of the students that match the filters. */
export function EnrollmentStats({ total, enrolled, pending }: EnrollmentStatsProps) {
  const cards = [
    { label: "Total Estudiantes Activos", value: total, Icon: ClipboardCheck, color: "text-primary" },
    { label: "Inscritos", value: enrolled, Icon: CheckCircle, color: "text-green-600" },
    { label: "Pendientes por Inscribir", value: pending, Icon: ClipboardCheck, color: "text-orange-500" },
  ];
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      {cards.map(({ label, value, Icon, color }) => (
        <Card key={label}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Icon className={`h-8 w-8 ${color}`} />
              <div>
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-sm text-muted-foreground">{label}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

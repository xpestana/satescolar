import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { EMAIL_STATUS_LABELS, type PayrollEmailStatus } from "@/lib/payroll/emailLog";

const STATUS_CLASSES: Record<PayrollEmailStatus, string> = {
  sent: "bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100",
  failed: "bg-red-100 text-red-800 border-red-200 hover:bg-red-100",
  skipped: "bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100",
};

export function EmailStatusBadge({ status }: { status: PayrollEmailStatus }) {
  return (
    <Badge variant="outline" className={cn("font-medium", STATUS_CLASSES[status])}>
      {EMAIL_STATUS_LABELS[status]}
    </Badge>
  );
}

import { CheckCircle2, CircleHelp, Gauge, MessageCircleQuestion, ThumbsUp } from "lucide-react";
import type { ReviewSummary } from "@/lib/help/helpReview";

/** Free neurons per day of the Cloudflare account (dev and prod share them). */
const FREE_NEURONS = 10_000;

interface HelpReviewSummaryProps {
  summary: ReviewSummary;
  usage: { neurons: number; requests: number } | null;
}

export function HelpReviewSummary({ summary, usage }: HelpReviewSummaryProps) {
  const cards = [
    { icon: MessageCircleQuestion, label: "Preguntas", value: String(summary.total), hint: "En el período", tone: "bg-blue-100 text-blue-700" },
    { icon: CircleHelp, label: "Por mejorar", value: String(summary.pendingGaps), hint: "Pendientes de revisar", tone: "bg-amber-100 text-amber-700" },
    {
      icon: CheckCircle2,
      label: "Bien respondidas",
      value: summary.answeredPercent === null ? "—" : `${summary.answeredPercent}%`,
      hint: "Sin contar fuera de tema ni sin acceso",
      tone: "bg-emerald-100 text-emerald-700",
    },
    { icon: ThumbsUp, label: "Opiniones", value: `${summary.liked} 👍 · ${summary.disliked} 👎`, hint: "De los usuarios", tone: "bg-violet-100 text-violet-700" },
    {
      icon: Gauge,
      label: "Uso de hoy",
      value: usage ? `${Math.round((usage.neurons / FREE_NEURONS) * 100)}%` : "—",
      hint: usage ? `${Math.round(usage.neurons)} de ${FREE_NEURONS} gratis · ${usage.requests} llamadas` : "Del plan gratis",
      tone: "bg-slate-100 text-slate-700",
    },
  ];
  return (
    <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map(({ icon: Icon, label, value, hint, tone }) => (
        <div key={label} className="flex items-start gap-3 rounded-xl border bg-card p-4 shadow-sm">
          <div className={`rounded-lg p-2 ${tone}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="text-xl font-bold leading-tight">{value}</p>
            <p className="text-xs text-muted-foreground">{hint}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

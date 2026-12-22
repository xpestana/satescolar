import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { HelpCategory } from "@/lib/help/helpChat";
import {
  CATEGORY_LABELS,
  REVIEW_STATUS_LABELS,
  REVIEW_STATUSES,
  ROLE_LABELS,
  usedSources,
  type HelpQuestion,
  type QuestionGroup,
  type ReviewStatus,
} from "@/lib/help/helpReview";

const CATEGORY_TONE: Partial<Record<HelpCategory, string>> = {
  answered: "bg-emerald-100 text-emerald-800",
  partial: "bg-amber-100 text-amber-800",
  guide_missing: "bg-amber-100 text-amber-800",
  feature_request: "bg-blue-100 text-blue-800",
  bug: "bg-red-100 text-red-800",
  error: "bg-red-100 text-red-800",
};

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("es-VE", { timeZone: "America/Caracas", dateStyle: "short", timeStyle: "short" });

interface QuestionGroupRowProps {
  group: QuestionGroup;
  previous: Map<string, string>;
  saving: boolean;
  onSetStatus: (ids: string[], status: ReviewStatus) => void;
}

export function QuestionGroupRow({ group, previous, saving, onSetStatus }: QuestionGroupRowProps) {
  const statuses = new Set(group.items.map((i) => i.reviewStatus));
  const status = statuses.size === 1 ? group.items[0].reviewStatus : undefined;
  const disliked = group.items.filter((i) => i.feedback === -1).length;
  const count = group.items.length;

  return (
    <Collapsible className="border-b last:border-b-0">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <CollapsibleTrigger className="group flex min-w-0 flex-1 items-start gap-3 rounded-md text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronDown
            className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
            aria-hidden="true"
          />
          <span className="min-w-0">
            <span className="block break-words font-medium">{group.title}</span>
            <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className={`border-transparent ${CATEGORY_TONE[group.category] ?? "bg-muted text-foreground"}`}>
                {CATEGORY_LABELS[group.category]}
              </Badge>
              <span>{ROLE_LABELS[group.role]}</span>
              <span>
                {count} {count === 1 ? "pregunta" : "preguntas"} · {group.schoolCount} {group.schoolCount === 1 ? "colegio" : "colegios"}
              </span>
              {disliked > 0 && <span>{disliked} 👎</span>}
              <span>Última: {formatDateTime(group.lastAt)}</span>
            </span>
          </span>
        </CollapsibleTrigger>
        <Select
          value={status ?? ""}
          disabled={saving}
          onValueChange={(v) => onSetStatus(group.items.map((i) => i.id), v as ReviewStatus)}
        >
          <SelectTrigger className="sm:w-40" aria-label={`Estado de: ${group.title}`}>
            <SelectValue placeholder="Varios estados" />
          </SelectTrigger>
          <SelectContent>
            {REVIEW_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {REVIEW_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <CollapsibleContent>
        <ul className="space-y-3 bg-muted/30 px-4 py-4 sm:pl-11">
          {group.items.map((item) => (
            <QuestionDetail key={item.id} item={item} previous={previous.get(item.id)} />
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

function QuestionDetail({ item, previous }: { item: HelpQuestion; previous?: string }) {
  const sources = usedSources(item.sources);
  return (
    <li className="rounded-lg border bg-card p-4 text-sm">
      <p className="text-xs text-muted-foreground">
        {item.schoolName} · {formatDateTime(item.createdAt)}
        {item.route && <> · desde {item.route}</>}
        {item.feedback && <> · {item.feedback === 1 ? "👍" : "👎"}</>}
      </p>
      {previous && <p className="mt-2 break-words text-xs text-muted-foreground">Antes preguntó: «{previous}»</p>}
      <p className="mt-2 break-words font-medium">{item.question}</p>
      <p className="mt-1 whitespace-pre-line break-words text-muted-foreground">{item.answer || "Sin respuesta"}</p>
      <p className="mt-2 break-words text-xs text-muted-foreground">
        {CATEGORY_LABELS[item.category]} · Guías usadas: {sources.length ? sources.join(", ") : "ninguna"}
      </p>
    </li>
  );
}

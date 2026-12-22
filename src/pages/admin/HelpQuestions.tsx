import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { HelpReviewSummary } from "@/components/admin/help/HelpReviewSummary";
import { QuestionGroupRow } from "@/components/admin/help/QuestionGroupRow";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Pagination } from "@/components/ui/data-pagination";
import { Input } from "@/components/ui/input";
import { TableSkeleton } from "@/components/ui/loading-skeletons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { REVIEW_MAX_ROWS, useHelpReview } from "@/hooks/useHelpReview";
import { usePageForFilters } from "@/hooks/usePageForFilters";
import {
  filterQuestions,
  groupQuestions,
  previousQuestions,
  REVIEW_STATUS_LABELS,
  REVIEW_STATUSES,
  REVIEW_VIEWS,
  ROLE_LABELS,
  summarizeQuestions,
  type ReviewFilters,
  type ReviewView,
} from "@/lib/help/helpReview";

const PER_PAGE = 20;
const VIEWS = Object.keys(REVIEW_VIEWS) as ReviewView[];

/** What people ask the help chat, to find the guides that are missing. */
export default function HelpQuestions() {
  const [days, setDays] = useState(30);
  const [filters, setFilters] = useState<ReviewFilters>({ view: "gaps", status: "new", role: "any", search: "" });
  const { questions, isLoading, error, usage, setStatus } = useHelpReview(days);
  const [page, setPage] = usePageForFilters(JSON.stringify([days, filters]));

  const summary = useMemo(() => summarizeQuestions(questions), [questions]);
  const previous = useMemo(() => previousQuestions(questions), [questions]);
  const matching = useMemo(() => filterQuestions(questions, filters), [questions, filters]);
  const groups = useMemo(
    () => groupQuestions(matching.filter(REVIEW_VIEWS[filters.view].matches)),
    [matching, filters.view],
  );
  const totalPages = Math.max(1, Math.ceil(groups.length / PER_PAGE));
  // Marking the last group of the last page leaves one page less.
  const currentPage = Math.min(page, totalPages);
  const visible = groups.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);
  const patch = (p: Partial<ReviewFilters>) => setFilters((f) => ({ ...f, ...p }));

  return (
    <DashboardLayout>
      <PageHeader
        title="Preguntas del Chat"
        description="Lo que los usuarios le preguntan al chat de ayuda. Revisa lo que no supo responder para escribir las guías que faltan."
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Preguntas del Chat" }]}
      />

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>No se pudieron cargar las preguntas.</AlertDescription>
        </Alert>
      )}
      {!isLoading && !error && <HelpReviewSummary summary={summary} usage={usage} />}

      <div className="rounded-xl border bg-card shadow-sm">
        <div className="space-y-3 border-b p-5">
          <Tabs value={filters.view} onValueChange={(v) => patch({ view: v as ReviewView })}>
            <TabsList className="flex h-auto flex-wrap justify-start">
              {VIEWS.map((v) => (
                <TabsTrigger key={v} value={v}>
                  {REVIEW_VIEWS[v].label} ({matching.filter(REVIEW_VIEWS[v].matches).length})
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_repeat(3,11rem)]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                aria-label="Buscar preguntas"
                placeholder="Buscar pregunta, respuesta o colegio..."
                value={filters.search}
                onChange={(e) => patch({ search: e.target.value })}
                className="pl-9"
              />
            </div>
            <Select value={filters.status} onValueChange={(v) => patch({ status: v as ReviewFilters["status"] })}>
              <SelectTrigger aria-label="Estado"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Todos los estados</SelectItem>
                {REVIEW_STATUSES.map((s) => <SelectItem key={s} value={s}>{REVIEW_STATUS_LABELS[s]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.role} onValueChange={(v) => patch({ role: v as ReviewFilters["role"] })}>
              <SelectTrigger aria-label="Rol"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Todos los roles</SelectItem>
                {Object.entries(ROLE_LABELS).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
              <SelectTrigger aria-label="Período"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Últimos 7 días</SelectItem>
                <SelectItem value="30">Últimos 30 días</SelectItem>
                <SelectItem value="90">Últimos 90 días</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {questions.length >= REVIEW_MAX_ROWS && (
            <p className="text-xs text-muted-foreground">
              Se muestran las {REVIEW_MAX_ROWS} preguntas más recientes del período.
            </p>
          )}
        </div>

        {isLoading ? (
          <TableSkeleton rows={6} columns={3} />
        ) : visible.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">No hay preguntas con estos filtros.</p>
        ) : (
          <>
            {visible.map((g) => (
              <QuestionGroupRow
                key={g.id}
                group={g}
                previous={previous}
                saving={setStatus.isPending}
                onSetStatus={(ids, status) => setStatus.mutate({ ids, status })}
              />
            ))}
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={groups.length}
              itemsPerPage={PER_PAGE}
            />
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

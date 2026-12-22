// Admin review of the help chat (/admin/ayuda/preguntas): which questions the guides don't cover,
// grouped by similar wording. Pure logic; the data comes from useHelpReview.
import { normalize, stems } from "../../../supabase/functions/_shared/help/knowledge.ts";
import type { HelpCategory, HelpChatRole } from "./helpChat";

export const REVIEW_STATUSES = ["new", "reviewed", "documented", "discarded"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  new: "Pendiente",
  reviewed: "Revisada",
  documented: "Guía lista",
  discarded: "Descartada",
};

export const CATEGORY_LABELS: Record<HelpCategory, string> = {
  answered: "Respondida",
  partial: "Respuesta parcial",
  guide_missing: "Falta guía",
  feature_request: "Función pedida",
  bug: "Error reportado",
  out_of_scope: "Fuera de tema",
  no_access: "Sin acceso",
  error: "Falló la IA",
  limited: "Llegó al límite",
};

export const ROLE_LABELS: Record<HelpChatRole, string> = {
  school: "Colegio",
  teacher: "Docente",
  representative: "Representante",
};

export interface HelpQuestion {
  id: string;
  conversationId: string;
  schoolId: string | null;
  schoolName: string;
  role: HelpChatRole;
  route: string;
  question: string;
  answer: string;
  category: HelpCategory;
  sources: string[];
  feedback: 1 | -1 | null;
  reviewStatus: ReviewStatus;
  createdAt: string;
}

export type ReviewView = "gaps" | "guide" | "feature" | "bug" | "disliked" | "all";

const GAP_CATEGORIES: readonly HelpCategory[] = ["partial", "guide_missing", "feature_request", "bug"];

export const REVIEW_VIEWS: Record<ReviewView, { label: string; matches: (q: HelpQuestion) => boolean }> = {
  gaps: { label: "Por mejorar", matches: (q) => GAP_CATEGORIES.includes(q.category) || q.feedback === -1 },
  guide: { label: "Falta guía", matches: (q) => q.category === "guide_missing" || q.category === "partial" },
  feature: { label: "Funciones pedidas", matches: (q) => q.category === "feature_request" },
  bug: { label: "Errores", matches: (q) => q.category === "bug" },
  disliked: { label: "No sirvió", matches: (q) => q.feedback === -1 },
  all: { label: "Todas", matches: () => true },
};

export interface ReviewFilters {
  view: ReviewView;
  status: ReviewStatus | "any";
  role: HelpChatRole | "any";
  search: string;
}

/** Everything but the view, so each tab can show its own count. */
export function filterQuestions(questions: HelpQuestion[], f: Omit<ReviewFilters, "view">): HelpQuestion[] {
  const term = normalize(f.search);
  return questions.filter(
    (q) =>
      (f.status === "any" || q.reviewStatus === f.status) &&
      (f.role === "any" || q.role === f.role) &&
      (!term || normalize(`${q.question} ${q.answer} ${q.schoolName}`).includes(term)),
  );
}

export interface QuestionGroup {
  /** Id of the newest question: stable while the list doesn't change. */
  id: string;
  title: string;
  role: HelpChatRole;
  category: HelpCategory;
  items: HelpQuestion[];
  schoolCount: number;
  lastAt: string;
}

const SIMILAR = 0.6;

/** Same topic: most words in common, and the same numbers ("planilla 31059" is not "31070"). */
export function isSameTopic(a: string, b: string): boolean {
  if (normalize(a) === normalize(b)) return true;
  const sa = new Set(stems(a));
  const sb = new Set(stems(b));
  if (!sa.size || !sb.size) return false;
  const numbers = (text: string) => (text.match(/\d+/g) ?? []).sort().join(" ");
  if (numbers(a) !== numbers(b)) return false;
  const common = [...sa].filter((s) => sb.has(s)).length;
  return common / (sa.size + sb.size - common) >= SIMILAR;
}

function mostFrequent<T>(values: T[]): T {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((x, y) => y[1] - x[1])[0][0];
}

/** Groups similar questions of the same role; the most asked first, then the most recent. */
export function groupQuestions(questions: HelpQuestion[]): QuestionGroup[] {
  const newestFirst = [...questions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const buckets: HelpQuestion[][] = [];
  for (const q of newestFirst) {
    const bucket = buckets.find((b) => b[0].role === q.role && isSameTopic(b[0].question, q.question));
    if (bucket) bucket.push(q);
    else buckets.push([q]);
  }
  return buckets
    .map((items) => ({
      id: items[0].id,
      title: items[0].question,
      role: items[0].role,
      category: mostFrequent(items.map((i) => i.category)),
      items,
      schoolCount: new Set(items.map((i) => i.schoolId).filter(Boolean)).size,
      lastAt: items[0].createdAt,
    }))
    .sort((a, b) => b.items.length - a.items.length || b.lastAt.localeCompare(a.lastAt));
}

/** Previous question of the same conversation, to understand follow-ups ("¿y cómo lo anulo?"). */
export function previousQuestions(questions: HelpQuestion[]): Map<string, string> {
  const last = new Map<string, string>();
  const previous = new Map<string, string>();
  for (const q of [...questions].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const before = last.get(q.conversationId);
    if (before) previous.set(q.id, before);
    last.set(q.conversationId, q.question);
  }
  return previous;
}

export interface ReviewSummary {
  total: number;
  pendingGaps: number;
  /** Share of the questions about SAT Escolar that got a full answer (0–100), null without data. */
  answeredPercent: number | null;
  liked: number;
  disliked: number;
}

export function summarizeQuestions(questions: HelpQuestion[]): ReviewSummary {
  // Off-topic, no access and limits are the chat working as intended: they don't count.
  const relevant = questions.filter((q) => q.category === "answered" || q.category === "error" || GAP_CATEGORIES.includes(q.category));
  const answered = relevant.filter((q) => q.category === "answered").length;
  return {
    total: questions.length,
    pendingGaps: questions.filter((q) => q.reviewStatus === "new" && REVIEW_VIEWS.gaps.matches(q)).length,
    answeredPercent: relevant.length ? Math.round((answered / relevant.length) * 100) : null,
    liked: questions.filter((q) => q.feedback === 1).length,
    disliked: questions.filter((q) => q.feedback === -1).length,
  };
}

/** The Edge Function marks with "*" the guides the answer used; the rest were only offered. */
export function usedSources(sources: string[]): string[] {
  return sources.filter((s) => s.startsWith("*")).map((s) => s.slice(1));
}

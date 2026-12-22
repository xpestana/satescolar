// Client side of the help chat (docs/desc/21-modulo-ia.md, etapa 2). The Edge Function
// `help-assistant` does the work; these are the shapes and the small pure helpers.

export type HelpCategory =
  | "answered"
  | "partial"
  | "guide_missing"
  | "feature_request"
  | "bug"
  | "out_of_scope"
  | "no_access"
  | "error"
  | "limited";

export interface HelpLink {
  route: string;
  label: string;
}

export interface HelpVideo {
  title: string;
  videoPath: string;
}

export interface HelpReply {
  message_id: string | null;
  conversation_id: string;
  answer: string;
  category: HelpCategory;
  link: HelpLink | null;
  videos: HelpVideo[];
}

export interface HelpChatEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  /** Assistant only. */
  messageId?: string | null;
  category?: HelpCategory;
  link?: HelpLink | null;
  videos?: HelpVideo[];
  feedback?: 1 | -1 | null;
  /** The request failed before the server answered (network). */
  failed?: boolean;
}

export const HELP_MAX_QUESTION = 500;
export const HELP_HISTORY_TURNS = 6;

/** Roles that see the chat (the Edge Function checks it too). */
export const HELP_CHAT_ROLES = ["school", "teacher", "representative"] as const;
export type HelpChatRole = (typeof HELP_CHAT_ROLES)[number];

export function isHelpChatRole(role: string | null | undefined): role is HelpChatRole {
  return !!role && (HELP_CHAT_ROLES as readonly string[]).includes(role);
}

/** Last turns sent as context so follow-ups ("¿y cómo lo anulo?") work. */
export function buildHistory(entries: HelpChatEntry[]): { role: "user" | "assistant"; content: string }[] {
  return entries
    .filter((e) => !e.failed && e.text.trim())
    .slice(-HELP_HISTORY_TURNS)
    .map((e) => ({ role: e.role, content: e.text }));
}

/** Screen of the last answer, so the next question keeps that topic. */
export function lastTopicRoute(entries: HelpChatEntry[]): string | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (e.role === "assistant" && e.link?.route) return e.link.route;
  }
  return null;
}

/** The model sometimes uses **bold** markdown; the bubble shows plain text. */
export function cleanAnswerText(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^\s*[-*]\s+/gm, "• ").trim();
}

/** Only in-app routes become buttons. */
export function isSafeAppRoute(route: string | null | undefined): route is string {
  return !!route && route.startsWith("/") && !route.startsWith("//") && !/[\s\\]/.test(route);
}

const GENERAL_SUGGESTIONS: Record<HelpChatRole, string[]> = {
  school: [
    "¿Dónde registro un pago?",
    "¿Cómo inscribo a un estudiante?",
    "¿Cómo le doy acceso a otra persona del colegio?",
  ],
  teacher: [
    "¿Cómo cargo las notas de una sección?",
    "¿Cómo paso asistencia de mi clase?",
    "¿Cómo publico una tarea en el aula virtual?",
  ],
  representative: [
    "¿Dónde veo las notas de mi hijo?",
    "¿Cómo reporto un pago?",
    "¿Cómo actualizo los datos de mi familia?",
  ],
};

/** Quick questions: the ones the current screen's tutorial answers, or general ones of the role. */
export function suggestionsFor(stepTitles: string[], role: HelpChatRole = "school"): string[] {
  const own = stepTitles.filter((t) => t.trim().endsWith("?")).slice(0, 3);
  return own.length ? own : GENERAL_SUGGESTIONS[role];
}

/** Screens with the floating exchange-rate box at the bottom left (ExchangeRateWidget). */
const RATE_WIDGET_ROUTES = ["/pagos/registro", "/pagos/nomina/registro"];

export function hasRateWidget(pathname: string): boolean {
  return RATE_WIDGET_ROUTES.includes(pathname.replace(/\/+$/, ""));
}

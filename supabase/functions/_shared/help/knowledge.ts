// Turns tutorials + general guides into small chunks and picks the ones relevant to a question.
// Workers AI has no prompt cache, so only the relevant chunks go to the model (cheaper, and it
// keeps the chat inside the free daily allowance).
import type {
  KnowledgeChunk,
  MenuItem,
  ScreenAccess,
  StaticGuide,
  TutorialRow,
} from "./types.ts";

export interface UserAccess {
  isOwner: boolean;
  permissions: ReadonlySet<string>;
  activeModules: ReadonlySet<string>;
}

/** What the user can do with a screen of the menu (null = the screen isn't in the menu). */
export function screenAccess(item: MenuItem | undefined, user: UserAccess): ScreenAccess {
  if (!item) return "ok";
  if (item.permission && !user.isOwner && !user.permissions.has(item.permission)) return "no_permission";
  if (item.modules.length && !item.modules.some((m) => user.activeModules.has(m))) return "locked";
  return "ok";
}

export function menuByRoute(menu: MenuItem[]): Map<string, MenuItem> {
  return new Map(menu.map((m) => [m.route, m]));
}

export function buildChunks(
  tutorials: TutorialRow[],
  guides: StaticGuide[],
  menu: MenuItem[],
  user: UserAccess,
): KnowledgeChunk[] {
  const byRoute = menuByRoute(menu);
  const chunks: KnowledgeChunk[] = [];
  for (const t of tutorials) {
    const item = byRoute.get(t.route);
    const access = screenAccess(item, user);
    const where = item ? `${item.section ? `${item.section} → ` : ""}${item.label}` : t.title;
    const steps = (t.steps ?? []).filter((s) => s.title || s.description);
    chunks.push({
      id: t.key,
      screen: t.title,
      route: t.route,
      title: `Pantalla ${t.title} (menú: ${where})`,
      text: `${t.message} Preguntas que explica: ${steps.map((s) => s.title).filter(Boolean).join(" / ")}`,
      keywords: `${where} ${t.title}`,
      access,
      videoPath: null,
    });
    steps.forEach((s, i) => {
      chunks.push({
        id: `${t.key}#${i + 1}`,
        screen: t.title,
        route: s.link_to?.startsWith("/") ? s.link_to : t.route,
        title: s.title ?? t.title,
        text: s.description ?? "",
        keywords: `${where} ${t.title}`,
        access,
        videoPath: s.video_path ?? null,
      });
    });
  }
  for (const g of guides) {
    chunks.push({
      id: g.id,
      screen: "General",
      route: g.route,
      title: g.title,
      text: g.body,
      keywords: g.keywords,
      access: screenAccess(g.route ? byRoute.get(g.route) : undefined, user),
      videoPath: null,
    });
  }
  return chunks;
}

const STOPWORDS = new Set(
  ("a al algo algun alguna como con cual cuales cuando de del donde el ella en es esa ese esta este " +
    "esto hay la las le les lo los me mi mis muy no o para pero por que se si sin sobre su sus te tengo " +
    "tu un una uno y ya yo hacer hago puedo quiero necesito sale salen favor hola gracias ver veo")
    .split(" "),
);

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim();
}

/** Crude Spanish stemming: drop a common ending, keep 5 letters ("pagos" and "pagar" → "pag"). */
export function stem(word: string): string {
  const base = word.length > 4 ? word.replace(/(ar|er|ir|os|as|es|o|a|s)$/, "") : word;
  return (base.length >= 3 ? base : word).slice(0, 5);
}

export function stems(text: string): string[] {
  const out: string[] = [];
  for (const w of normalize(text).split(" ")) {
    if (!w || STOPWORDS.has(w) || (w.length < 3 && !/\d/.test(w))) continue;
    out.push(stem(w));
  }
  return out;
}

export interface RetrieveOptions {
  question: string;
  /** Recent user messages, so follow-ups ("¿y cómo lo anulo?") keep the topic. */
  context?: string;
  currentRoute?: string | null;
  /** Screen of the previous answer: its steps go in whole, for follow-up questions. */
  topicRoute?: string | null;
  limit?: number;
  /** Cap after adding the rest of the best screen. */
  maxTotal?: number;
}

/** Scores chunks by shared word stems (weighted by rarity), best first, only those that match. */
export function scoreChunks(
  chunks: KnowledgeChunk[],
  opts: Pick<RetrieveOptions, "question" | "context" | "currentRoute">,
): { c: KnowledgeChunk; score: number }[] {
  const fields = chunks.map((c) => ({
    title: new Set(stems(c.title)),
    keys: new Set(stems(`${c.keywords} ${c.screen}`)),
    text: new Set(stems(c.text)),
  }));
  const df = new Map<string, number>();
  for (const f of fields) {
    for (const s of new Set([...f.title, ...f.keys, ...f.text])) df.set(s, (df.get(s) ?? 0) + 1);
  }
  const n = chunks.length || 1;
  const idf = (s: string) => Math.log(1 + n / (df.get(s) ?? n));
  const main = [...new Set(stems(opts.question))];
  const extra = [...new Set(stems(opts.context ?? ""))].filter((s) => !main.includes(s));

  const scored = chunks.map((c, i) => {
    const f = fields[i];
    let score = 0;
    const add = (s: string, w: number) => {
      const field = (f.title.has(s) ? 3 : 0) + (f.keys.has(s) ? 2 : 0) + (f.text.has(s) ? 1 : 0);
      score += field * idf(s) * w;
    };
    main.forEach((s) => add(s, 1));
    extra.forEach((s) => add(s, 0.35));
    if (opts.currentRoute && c.route === opts.currentRoute) score += score > 0 ? 1.5 : 0.4;
    return { c, score };
  });
  return scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
}

/** Picks the chunks for the model: the best ones, the rest of the best screen and the current one. */
export function retrieve(chunks: KnowledgeChunk[], opts: RetrieveOptions): KnowledgeChunk[] {
  const limit = opts.limit ?? 6;
  const picked = scoreChunks(chunks, opts).slice(0, limit).map((x) => x.c);

  // The best screen goes in whole (its steps are short): a follow-up like "¿y si paga solo una
  // parte?" needs the "abono" step even when it shares no words with the question.
  const maxTotal = opts.maxTotal ?? 14;
  const addScreen = (key: string | undefined) => {
    if (!key) return;
    const siblings = chunks.filter((c) => c.id.split("#")[0] === key && !picked.includes(c));
    picked.push(...siblings.slice(0, Math.max(0, maxTotal - picked.length)));
  };
  const screenOf = (route: string | null | undefined) =>
    route ? chunks.find((c) => c.route === route && !c.id.includes("#"))?.id : undefined;
  addScreen(screenOf(opts.topicRoute));
  if (picked[0]?.route) addScreen(picked[0].id.split("#")[0]);

  // "¿Qué hago aquí?": always include the overview of the screen the user is on.
  const here = opts.currentRoute
    ? chunks.find((c) => c.route === opts.currentRoute && !c.id.includes("#"))
    : undefined;
  if (here && !picked.includes(here)) picked.push(here);
  return picked;
}

/**
 * True when the question is clearly about a screen the user has no permission for: the best match
 * is such a screen and nothing the user can use comes close. Then the chat only says to ask the
 * owner, and the model never sees those guides.
 */
export function asksAboutForbidden(
  chunks: KnowledgeChunk[],
  opts: Pick<RetrieveOptions, "question" | "context" | "currentRoute">,
): boolean {
  const scored = scoreChunks(chunks, opts);
  const top = scored[0];
  if (!top || top.c.access !== "no_permission") return false;
  const bestAllowed = scored.find((x) => x.c.access !== "no_permission")?.score ?? 0;
  return bestAllowed < top.score * 0.6;
}

/** Mailbox names that are not a person's name ("school@…", "info@…"). */
const GENERIC_MAILBOXES = new Set(
  "school colegio escuela admin administracion administrador info informacion contacto soporte user usuario test prueba demo direccion secretaria caja pagos"
    .split(" "),
);

/** First name for the greeting: profile name, else the e-mail's first word ("Hola, Xavier"). */
export function greetingName(fullName: string | null | undefined, email: string | null | undefined): string | null {
  const fromName = (fullName ?? "").trim().split(/\s+/)[0];
  const mailbox = (email ?? "").split("@")[0].split(/[._\-+]/)[0].replace(/\d+/g, "");
  const fromEmail = GENERIC_MAILBOXES.has(mailbox.toLowerCase()) ? "" : mailbox;
  const raw = fromName || fromEmail;
  if (!raw || raw.length < 2) return null;
  return raw.charAt(0).toLocaleUpperCase("es") + raw.slice(1).toLocaleLowerCase("es");
}

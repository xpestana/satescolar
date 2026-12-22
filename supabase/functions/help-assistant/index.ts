// Chat de ayuda (docs/desc/21-modulo-ia.md, etapa 2). Answers how to use SAT Escolar with the
// tutorials (read from the DB) and the general guides of docs/ayuda, through Workers AI (Gemma 4).
// Free for the school: a daily neuron budget keeps it inside Cloudflare's free allowance.
//
// Every action may send role: the role the user is acting with (a school employee can also be a
// representative); it must be one of the user's roles.
// POST { action?: "ask", question, route?, conversation_id, history?, topic_route? }
//   topic_route = the link route of the previous answer, so follow-ups keep that screen.
//   → { message_id, answer, category, link, videos }
// POST { action: "feedback", message_id, value: 1 | -1 } → { ok: true }
// POST { action: "hello" } → { name } (first name for the greeting)
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCallerRole } from "../_shared/callerRole.ts";
import { createWorkersAiModel, type ChatModel } from "../_shared/ai/workersAi.ts";
import {
  asksAboutForbidden,
  buildChunks,
  entryRoute,
  greetingName,
  menuByRoute,
  retrieve,
  routeMatches,
  type UserAccess,
} from "../_shared/help/knowledge.ts";
import { buildMessages, finalizeAnswer, noAccessAnswer, parseModelAnswer } from "../_shared/help/prompt.ts";
import type { HelpRole, TutorialRow } from "../_shared/help/types.ts";
import { STATIC_KNOWLEDGE } from "./guides.generated.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** Roles that have the chat (docs/desc/21-modulo-ia.md). */
const ENABLED_ROLES: HelpRole[] = ["school", "teacher", "representative"];
const MAX_QUESTION_CHARS = 500;
const MAX_HISTORY = 6;
const MAX_HISTORY_CHARS = 600;
const PER_USER_DAILY = Number(Deno.env.get("HELP_PER_USER_DAILY") ?? 30);
/** Below Cloudflare's free 10.000 neurons/day, with room for other uses of the account. */
const DAILY_NEURON_BUDGET = Number(Deno.env.get("HELP_DAILY_NEURON_BUDGET") ?? 9000);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LIMIT_USER =
  "Llegaste al límite de preguntas de hoy. Mañana puedes seguir preguntando; mientras tanto, el botón «Ver tutorial» de cada pantalla tiene los videos.";
const LIMIT_GLOBAL =
  "El chat de ayuda descansa por hoy y vuelve mañana. Mientras tanto, el botón «Ver tutorial» de cada pantalla tiene los videos.";
const AI_ERROR =
  "No pude responder en este momento. Intenta de nuevo en un rato o mira el botón «Ver tutorial» de la pantalla.";

// Tutorials change rarely; keep them per isolate for a few minutes.
const TUTORIAL_TTL_MS = 5 * 60_000;
const tutorialCache = new Map<string, { at: number; rows: TutorialRow[] }>();

async function loadTutorials(admin: SupabaseClient, role: HelpRole): Promise<TutorialRow[]> {
  const hit = tutorialCache.get(role);
  if (hit && Date.now() - hit.at < TUTORIAL_TTL_MS) return hit.rows;
  const { data, error } = await admin
    .from("tutorials")
    .select("key, route, title, message, steps")
    .eq("role", role)
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw error;
  const rows = (data ?? []) as TutorialRow[];
  tutorialCache.set(role, { at: Date.now(), rows });
  return rows;
}

async function loadUserAccess(
  admin: SupabaseClient,
  userId: string,
  schoolId: string,
  role: HelpRole,
  isOwner: boolean,
): Promise<UserAccess> {
  const now = new Date().toISOString();
  const { data: mods } = await admin
    .from("school_modules")
    .select("module_key, expires_at")
    .eq("school_id", schoolId)
    .eq("enabled", true);
  const activeModules = new Set(
    (mods ?? [])
      .filter((m: { expires_at: string | null }) => !m.expires_at || m.expires_at > now)
      .map((m: { module_key: string }) => m.module_key),
  );
  const permissions = new Set<string>();
  // Teachers and representatives have no permission profiles: their menu has no permission keys.
  if (role === "school" && !isOwner) {
    const { data: assigns } = await admin
      .from("school_user_profiles")
      .select("profile_id")
      .eq("user_id", userId)
      .eq("school_id", schoolId);
    const ids = (assigns ?? []).map((a: { profile_id: string }) => a.profile_id);
    if (ids.length) {
      const { data: items } = await admin
        .from("permission_profile_items")
        .select("permission_key")
        .in("profile_id", ids);
      for (const i of items ?? []) permissions.add((i as { permission_key: string }).permission_key);
    }
  }
  return { role, isOwner: role === "school" && isOwner, permissions, activeModules };
}

/** Name for "¡Hola, …!": the teacher's first name, the family's surname (one shared account). */
async function helloName(
  admin: SupabaseClient,
  userId: string,
  email: string | undefined,
  role: HelpRole,
  schoolId: string,
): Promise<string | null> {
  if (role === "teacher") {
    const { data } = await admin
      .from("teachers").select("form_data").eq("user_id", userId).eq("school_id", schoolId).limit(1).maybeSingle();
    const first = (data as { form_data?: Record<string, unknown> } | null)?.form_data?.primer_nombre;
    if (typeof first === "string" && first.trim()) return greetingName(first, null);
  }
  if (role === "representative") {
    const { data } = await admin
      .from("families").select("father_last_name, mother_last_name").eq("user_id", userId).limit(1).maybeSingle();
    const f = data as { father_last_name?: string | null; mother_last_name?: string | null } | null;
    const surname = [f?.father_last_name, f?.mother_last_name].filter(Boolean).join(" ").trim();
    if (surname) return `familia ${surname.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase())}`;
    return null;
  }
  const { data: profile } = await admin.from("profiles").select("full_name").eq("id", userId).maybeSingle();
  return greetingName((profile as { full_name?: string } | null)?.full_name, email);
}

function utcDayStart(): string {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).toISOString();
}

function cleanHistory(raw: unknown): { role: "user" | "assistant"; content: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((h) => h && (h.role === "user" || h.role === "assistant") && typeof h.content === "string")
    .slice(-MAX_HISTORY)
    .map((h) => ({ role: h.role, content: String(h.content).slice(0, MAX_HISTORY_CHARS) }));
}

function getModel(): ChatModel | null {
  const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID")?.trim();
  const token = Deno.env.get("CLOUDFLARE_AI_TOKEN")?.trim();
  if (!accountId || !token) return null;
  return createWorkersAiModel({ accountId, token, model: Deno.env.get("HELP_AI_MODEL") || undefined });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "No autorizado" }, 401);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: { user } } = await admin.auth.getUser(authHeader.replace("Bearer ", ""));
    if (!user) return json({ error: "No autorizado" }, 401);

    const body = await req.json().catch(() => ({}));
    const wanted = ENABLED_ROLES.includes(body.role) ? [body.role as HelpRole] : ENABLED_ROLES;
    const roleRow = await getCallerRole(admin, user.id, wanted, { requireSchool: true });
    if (!roleRow?.school_id) return json({ error: "El chat de ayuda no está disponible para tu usuario." }, 403);
    const role = roleRow.role as HelpRole;
    const schoolId = roleRow.school_id;

    if (body.action === "hello") return json({ name: await helloName(admin, user.id, user.email, role, schoolId) });

    if (body.action === "feedback") {
      const value = Number(body.value);
      if (!UUID_RE.test(String(body.message_id ?? "")) || (value !== 1 && value !== -1)) {
        return json({ error: "Datos inválidos" }, 400);
      }
      const { error } = await admin
        .from("help_messages")
        .update({ feedback: value })
        .eq("id", body.message_id)
        .eq("user_id", user.id);
      if (error) throw error;
      return json({ ok: true });
    }

    const question = String(body.question ?? "").trim();
    if (!question) return json({ error: "Escribe tu pregunta." }, 400);
    if (question.length > MAX_QUESTION_CHARS) {
      return json({ error: `La pregunta es muy larga (máximo ${MAX_QUESTION_CHARS} caracteres).` }, 400);
    }
    const conversationId = UUID_RE.test(String(body.conversation_id ?? "")) ? body.conversation_id : crypto.randomUUID();
    const route = typeof body.route === "string" && body.route.startsWith("/") ? body.route.slice(0, 300) : "";
    const history = cleanHistory(body.history);
    const topicRoute = typeof body.topic_route === "string" && body.topic_route.startsWith("/") ? body.topic_route : null;

    const save = async (row: Record<string, unknown>) => {
      const { data, error } = await admin
        .from("help_messages")
        .insert({ conversation_id: conversationId, user_id: user.id, school_id: schoolId, role, route, question, ...row })
        .select("id")
        .single();
      if (error) console.error("[help-assistant] insert failed:", error);
      return (data as { id: string } | null)?.id ?? null;
    };
    const reply = (messageId: string | null, answer: string, category: string, extra: Record<string, unknown> = {}) =>
      json({ message_id: messageId, conversation_id: conversationId, answer, category, link: null, videos: [], ...extra });

    // Limits: per user per day, and the global free allowance.
    const { count } = await admin
      .from("help_messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", utcDayStart())
      .neq("category", "limited");
    if ((count ?? 0) >= PER_USER_DAILY) {
      return reply(await save({ answer: LIMIT_USER, category: "limited" }), LIMIT_USER, "limited");
    }
    const { data: usage } = await admin
      .from("help_usage_daily")
      .select("neurons")
      .eq("day", utcDayStart().slice(0, 10))
      .maybeSingle();
    if (Number((usage as { neurons?: number } | null)?.neurons ?? 0) >= DAILY_NEURON_BUDGET) {
      return reply(await save({ answer: LIMIT_GLOBAL, category: "limited" }), LIMIT_GLOBAL, "limited");
    }

    const model = getModel();
    if (!model) {
      console.error("[help-assistant] CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_AI_TOKEN missing");
      return reply(await save({ answer: AI_ERROR, category: "error" }), AI_ERROR, "error");
    }

    const knowledge = STATIC_KNOWLEDGE[role];
    const [tutorials, access] = await Promise.all([
      loadTutorials(admin, role),
      loadUserAccess(admin, user.id, schoolId, role, roleRow.is_owner === true),
    ]);
    const allChunks = buildChunks(tutorials, knowledge.guides, knowledge.menu, access);
    // The path has ids (/teacher/materias/<id>/notas): find its tutorial and the menu entry it opens from.
    const currentTutorial = route
      ? tutorials.find((t) => t.route === route) ?? tutorials.find((t) => routeMatches(t.route, route))
      : undefined;
    const routeKey = route ? entryRoute(currentTutorial?.route ?? route, menuByRoute(knowledge.menu)) : null;
    const context = history.filter((h) => h.role === "user").map((h) => h.content).join(" ");
    // Permissions first: a question about a screen the user can't use gets a fixed answer, and
    // the guides of those screens never reach the model.
    if (asksAboutForbidden(allChunks, { question, context, currentRoute: routeKey })) {
      const fixed = noAccessAnswer(role);
      return reply(await save({ answer: fixed, category: "no_access" }), fixed, "no_access");
    }
    const chunks = allChunks.filter((c) => c.access !== "no_permission");
    const picked = retrieve(chunks, {
      question,
      context,
      currentRoute: routeKey,
      topicRoute: history.length ? topicRoute : null,
    });
    const currentScreen = currentTutorial?.title
      ?? knowledge.menu.find((m) => m.route === route)?.label
      ?? null;

    const started = Date.now();
    let result;
    try {
      result = await model.chat({
        messages: buildMessages({
          question, history, menu: knowledge.menu, chunks: picked, user: access,
          currentRoute: routeKey, currentScreen,
        }),
        maxTokens: 600,
        temperature: 0.2,
        json: "object",
      });
    } catch (e) {
      console.error("[help-assistant] model error:", e);
      return reply(
        await save({ answer: AI_ERROR, category: "error", model: model.model, latency_ms: Date.now() - started }),
        AI_ERROR,
        "error",
      );
    }
    const latency = Date.now() - started;
    const { error: usageError } = await admin.rpc("help_add_usage", { _neurons: result.neurons });
    if (usageError) console.error("[help-assistant] usage not recorded:", usageError);

    const final = finalizeAnswer(parseModelAnswer(result.content), picked, knowledge.menu, access);
    const messageId = await save({
      answer: final.answer,
      category: final.category,
      sources: picked.map((c) => (final.sources.includes(c.id) ? `*${c.id}` : c.id)),
      model: result.model,
      neurons: result.neurons,
      latency_ms: latency,
    });
    return reply(messageId, final.answer, final.category, { link: final.link, videos: final.videos });
  } catch (error) {
    console.error("[help-assistant] error:", error);
    return json({ error: "No pude responder en este momento. Intenta de nuevo." }, 500);
  }
}

if (import.meta.main) Deno.serve(handler);

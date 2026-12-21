// Adapter to Cloudflare Workers AI (docs/desc/21-modulo-ia.md: "Proveedor aislado").
// Changing provider means writing another adapter with the same `ChatModel` shape.

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  maxTokens: number;
  temperature?: number;
  /**
   * "object" asks for any JSON object (json_object). Strict json_schema made Gemma 4 run into the
   * timeout now and then (2026-12-21), so callers describe the shape in the prompt instead.
   */
  json?: "object";
}

export interface ChatResult {
  content: string;
  /** Cloudflare's billing unit; the free plan gives 10.000 per day. */
  neurons: number;
  model: string;
}

export interface ChatModel {
  readonly model: string;
  chat(req: ChatRequest): Promise<ChatResult>;
}

export const DEFAULT_WORKERS_AI_MODEL = "@cf/google/gemma-4-26b-a4b-it";

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export class WorkersAiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function createWorkersAiModel(opts: {
  accountId: string;
  token: string;
  model?: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
}): ChatModel {
  const model = opts.model ?? DEFAULT_WORKERS_AI_MODEL;
  const doFetch = opts.fetchImpl ?? fetch;
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(opts.accountId)}/ai/run/${model}`;
  return {
    model,
    async chat(req) {
      const body: Record<string, unknown> = {
        messages: req.messages,
        max_completion_tokens: req.maxTokens,
        temperature: req.temperature ?? 0.2,
        // Gemma 4 reasons by default: slower and most of the tokens. A help answer doesn't need it.
        chat_template_kwargs: { enable_thinking: false },
      };
      if (req.json === "object") body.response_format = { type: "json_object" };
      const res = await doFetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${opts.token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
      });
      const json = await res.json().catch(() => null) as
        | { success?: boolean; errors?: { message?: string }[]; result?: Record<string, unknown> }
        | null;
      if (!res.ok || !json?.success) {
        const msg = json?.errors?.map((e) => e.message).filter(Boolean).join("; ") || `HTTP ${res.status}`;
        throw new WorkersAiError(`Workers AI: ${msg}`, res.status);
      }
      const result = json.result ?? {};
      const choices = result.choices as { message?: { content?: string | null } }[] | undefined;
      const content = String(choices?.[0]?.message?.content ?? result.response ?? "");
      const usage = result.usage as { neurons?: number } | undefined;
      return { content, neurons: Number(usage?.neurons ?? 0), model };
    },
  };
}

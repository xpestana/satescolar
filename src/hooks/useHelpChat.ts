import { useCallback, useEffect, useRef, useState } from "react";
import { invokeEdgeFunction } from "@/lib/invokeEdgeFunction";
import {
  buildHistory,
  lastTopicRoute,
  type HelpChatEntry,
  type HelpReply,
} from "@/lib/help/helpChat";

const STORAGE_KEY = "sat-help-chat";

interface Stored {
  conversationId: string;
  entries: HelpChatEntry[];
}

function load(userId: string): Stored {
  try {
    const raw = sessionStorage.getItem(`${STORAGE_KEY}:${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Stored;
      if (parsed?.conversationId && Array.isArray(parsed.entries)) return parsed;
    }
  } catch {
    /* corrupt storage: start over */
  }
  return { conversationId: crypto.randomUUID(), entries: [] };
}

/**
 * State of the help chat. The conversation lives in sessionStorage (per user): it survives page
 * changes and reloads, and is gone when the tab closes.
 */
export function useHelpChat(userId: string | null, route: string, role: string = "school") {
  const [state, setState] = useState<Stored>(() =>
    userId ? load(userId) : { conversationId: crypto.randomUUID(), entries: [] },
  );
  const [sending, setSending] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (userId) setState(load(userId));
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    try {
      sessionStorage.setItem(`${STORAGE_KEY}:${userId}`, JSON.stringify(state));
    } catch {
      /* storage full or blocked: the chat still works in memory */
    }
  }, [state, userId]);

  const ask = useCallback(
    async (question: string) => {
      const text = question.trim();
      if (!text || sending) return;
      const { conversationId, entries } = stateRef.current;
      const userEntry: HelpChatEntry = { id: crypto.randomUUID(), role: "user", text };
      setState((s) => ({ ...s, entries: [...s.entries, userEntry] }));
      setSending(true);
      try {
        const reply = await invokeEdgeFunction<HelpReply>(
          "help-assistant",
          {
            question: text,
            role,
            route,
            conversation_id: conversationId,
            history: buildHistory(entries),
            topic_route: lastTopicRoute(entries),
          },
          "No pude responder en este momento. Intenta de nuevo.",
        );
        setState((s) => ({
          ...s,
          entries: [
            ...s.entries,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              text: reply.answer,
              messageId: reply.message_id,
              category: reply.category,
              link: reply.link,
              videos: reply.videos ?? [],
              feedback: null,
            },
          ],
        }));
      } catch (e) {
        setState((s) => ({
          ...s,
          entries: [
            ...s.entries,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              text: e instanceof Error ? e.message : "No pude responder en este momento.",
              failed: true,
            },
          ],
        }));
      } finally {
        setSending(false);
      }
    },
    [route, role, sending],
  );

  const rate = useCallback(async (entryId: string, value: 1 | -1) => {
    const entry = stateRef.current.entries.find((e) => e.id === entryId);
    if (!entry?.messageId || entry.feedback === value) return;
    setState((s) => ({
      ...s,
      entries: s.entries.map((e) => (e.id === entryId ? { ...e, feedback: value } : e)),
    }));
    try {
      await invokeEdgeFunction(
        "help-assistant",
        { action: "feedback", role, message_id: entry.messageId, value },
        "No se pudo guardar tu opinión.",
      );
    } catch {
      setState((s) => ({
        ...s,
        entries: s.entries.map((e) => (e.id === entryId ? { ...e, feedback: entry.feedback ?? null } : e)),
      }));
    }
  }, [role]);

  // First name for "¡Hola, Xavier!": asked once per tab, no AI involved.
  const [name, setName] = useState<string | null>(() => sessionStorage.getItem(`${STORAGE_KEY}:name:${userId}`));
  const loadName = useCallback(async () => {
    if (!userId || name) return;
    try {
      const r = await invokeEdgeFunction<{ name: string | null }>("help-assistant", { action: "hello", role }, "");
      if (r.name) {
        setName(r.name);
        sessionStorage.setItem(`${STORAGE_KEY}:name:${userId}`, r.name);
      }
    } catch {
      /* the greeting works without a name */
    }
  }, [userId, name, role]);

  const reset = useCallback(() => {
    setState({ conversationId: crypto.randomUUID(), entries: [] });
  }, []);

  return { entries: state.entries, sending, ask, rate, reset, name, loadName };
}

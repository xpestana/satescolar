import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useLocation } from "react-router-dom";
import { RotateCcw, SendHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { useHelpChat } from "@/hooks/useHelpChat";
import { useTutorials } from "@/hooks/useTutorials";
import { Mascot } from "@/components/tutorials/Mascot";
import { findTutorialForPath } from "@/lib/tutorials/tutorialRules";
import {
  hasRateWidget,
  HELP_MAX_QUESTION,
  isHelpChatRole,
  suggestionsFor,
  type HelpChatRole,
} from "@/lib/help/helpChat";
import { HelpChatMessage } from "./HelpChatMessage";

/**
 * Free help chat (docs/desc/21-modulo-ia.md, etapa 2): a floating button with the tutorials'
 * mascot, bottom left (the menu is on the right). Answers only about using SAT Escolar.
 */
const OPEN_KEY = "sat-help-chat:open";

export function HelpChat() {
  const { user, userRole } = useAuth();
  if (!user || !isHelpChatRole(userRole)) return null;
  // One conversation per role: a school employee who is also a representative keeps them apart.
  return <HelpChatPanel key={userRole} userId={userRole === "school" ? user.id : `${user.id}:${userRole}`} chatRole={userRole} />;
}

function HelpChatPanel({ userId, chatRole }: { userId: string; chatRole: HelpChatRole }) {
  const { pathname } = useLocation();
  const isMobile = useIsMobile();
  // Payment and payroll registration have the exchange-rate box bottom left: sit next to it.
  const left = !isMobile && hasRateWidget(pathname) ? "calc(16rem + 2rem)" : "1rem";
  // Each screen mounts its own layout: keep the panel open across "Ir a …" (per tab).
  const [open, setOpenState] = useState(() => {
    try { return sessionStorage.getItem(OPEN_KEY) === "1"; } catch { return false; }
  });
  const setOpen = (v: boolean) => {
    setOpenState(v);
    try { sessionStorage.setItem(OPEN_KEY, v ? "1" : "0"); } catch { /* ignore */ }
  };
  const [draft, setDraft] = useState("");
  const { entries, sending, ask, rate, reset, name, loadName } = useHelpChat(userId, pathname, chatRole);
  const { role, tutorials } = useTutorials();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const suggestions = useMemo(() => {
    const t = findTutorialForPath(tutorials, role, pathname);
    return suggestionsFor((t?.steps ?? []).map((s) => s.title ?? ""), chatRole);
  }, [tutorials, role, pathname, chatRole]);

  useEffect(() => {
    if (open) listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [entries.length, sending, open]);

  useEffect(() => {
    if (open && !isMobile) inputRef.current?.focus();
    if (open) void loadName();
  }, [open, isMobile, loadName]);

  const send = (text: string) => {
    if (!text.trim() || sending) return;
    setDraft("");
    void ask(text);
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(draft);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(draft);
    }
    if (e.key === "Escape") setOpen(false);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{ left }}
          className="group fixed bottom-3 z-40 flex flex-col items-center rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-label="Abrir el chat de ayuda"
        >
          {/* Soft halo behind the mascot so she stands out on any page. */}
          <span className="relative flex h-24 w-24 items-end justify-center">
            <span
              aria-hidden="true"
              className="absolute inset-x-2 bottom-1 top-4 rounded-full bg-gradient-to-br from-primary/30 via-primary/15 to-transparent blur-[2px] transition-transform duration-300 group-hover:scale-110"
            />
            <Mascot
              pose="wave"
              float
              className="relative h-24 w-24 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105"
            />
          </span>
          <span className="-mt-1 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-lg ring-2 ring-background transition-colors group-hover:bg-primary/90">
            ¿Necesitas ayuda?
          </span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Chat de ayuda de SAT Escolar"
          className={cn(
            "fixed z-[60] flex flex-col overflow-hidden border bg-background shadow-2xl",
            isMobile ? "inset-0" : "bottom-4 left-4 h-[min(640px,calc(100vh-6rem))] w-[400px] rounded-2xl",
          )}
        >
          <header className="relative flex shrink-0 items-end gap-3 border-b bg-gradient-to-br from-primary/15 via-primary/5 to-background px-4 pt-3">
            <Mascot pose={sending ? "thinking" : "wave"} className="h-20 w-20 shrink-0" float={!sending} />
            <div className="min-w-0 flex-1 pb-3">
              <h2 className="text-base font-semibold leading-tight text-foreground">Ayuda de SAT Escolar</h2>
              <p className="text-xs text-muted-foreground">
                Te digo dónde está cada cosa y cómo se hace. Respuestas con IA: revisa antes de guardar.
              </p>
            </div>
            <div className="absolute right-2 top-2 flex gap-1">
              {entries.length > 0 && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  onClick={reset}
                  disabled={sending}
                  aria-label="Empezar una conversación nueva"
                  title="Conversación nueva"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => setOpen(false)}
                aria-label="Cerrar el chat de ayuda"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </header>

          <div ref={listRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
            <div className="flex max-w-[92%] flex-col gap-2">
              <p className="rounded-2xl rounded-bl-sm border bg-card px-3.5 py-2.5 text-sm leading-relaxed shadow-sm">
                {name ? `¡Hola, ${name}!` : "¡Hola!"} Pregúntame cómo hacer algo en SAT Escolar o dónde queda una
                opción, y te llevo a la pantalla con su video.
              </p>
              {entries.length === 0 && (
                <div className="flex flex-col items-start gap-1.5">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-full border bg-background px-3 py-1.5 text-left text-xs text-foreground transition-colors hover:border-primary/50 hover:bg-primary/5"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {entries.map((e, i) => (
              <HelpChatMessage
                offerWhatsapp={chatRole === "school"}
                key={e.id}
                entry={e}
                question={e.role === "assistant" ? entries[i - 1]?.text : undefined}
                onRate={rate}
                onNavigate={() => isMobile && setOpen(false)}
              />
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="flex gap-1" aria-hidden="true">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60" />
                </span>
                Buscando en las guías…
              </div>
            )}
          </div>

          <form onSubmit={onSubmit} className="shrink-0 border-t bg-background p-3">
            <div className="flex items-end gap-2">
              <Textarea
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, HELP_MAX_QUESTION))}
                onKeyDown={onKeyDown}
                rows={1}
                placeholder="Escribe tu pregunta…"
                aria-label="Tu pregunta"
                className="max-h-32 min-h-[40px] resize-none text-sm"
                disabled={sending}
              />
              <Button type="submit" size="icon" className="h-10 w-10 shrink-0" disabled={!draft.trim() || sending} aria-label="Enviar">
                <SendHorizontal className="h-4 w-4" />
              </Button>
            </div>
            {draft.length > HELP_MAX_QUESTION - 80 && (
              <p className="mt-1 text-right text-[0.7rem] text-muted-foreground">
                {draft.length}/{HELP_MAX_QUESTION}
              </p>
            )}
          </form>
        </section>
      )}
    </>
  );
}

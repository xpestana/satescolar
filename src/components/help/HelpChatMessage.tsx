import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, MessageCircle, PlayCircle, ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TutorialVideo } from "@/components/tutorials/TutorialVideo";
import { tutorialMediaUrl } from "@/lib/tutorials/tutorialRules";
import { cleanAnswerText, isSafeAppRoute, type HelpChatEntry } from "@/lib/help/helpChat";
import { buildWhatsappUrl, SALES_WHATSAPP_PHONE } from "@/lib/modules/salesContact";

interface HelpChatMessageProps {
  entry: HelpChatEntry;
  /** The user's question this entry answers (for the pre-filled WhatsApp message). */
  question?: string;
  onRate: (entryId: string, value: 1 | -1) => void;
  /** Closes the panel after "Ir a …" on small screens. */
  onNavigate: () => void;
  /** School staff get «Pedirla por WhatsApp» for things SAT Escolar doesn't have. */
  offerWhatsapp?: boolean;
}

export function HelpChatMessage({ entry, question, onRate, onNavigate, offerWhatsapp = false }: HelpChatMessageProps) {
  const navigate = useNavigate();
  const [openVideo, setOpenVideo] = useState<string | null>(null);

  if (entry.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground">
          {entry.text}
        </p>
      </div>
    );
  }

  const canRate = !!entry.messageId && !entry.failed && entry.category !== "limited";
  return (
    <div className="flex max-w-[92%] flex-col gap-2">
      <p
        className={cn(
          "whitespace-pre-line break-words rounded-2xl rounded-bl-sm border bg-card px-3.5 py-2.5 text-sm leading-relaxed text-foreground shadow-sm",
          entry.failed && "border-destructive/40 text-destructive",
        )}
      >
        {cleanAnswerText(entry.text)}
      </p>

      {offerWhatsapp && entry.category === "feature_request" && (
        <Button asChild size="sm" className="h-8 w-fit gap-1.5 bg-emerald-600 hover:bg-emerald-700">
          <a
            href={buildWhatsappUrl(
              SALES_WHATSAPP_PHONE,
              `Hola 👋. Quiero pedir que SAT Escolar agregue esto: ${(question ?? "").slice(0, 300)}`,
            )}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Pedirla por WhatsApp
          </a>
        </Button>
      )}

      {(entry.link || (entry.videos?.length ?? 0) > 0) && (
        <div className="flex flex-wrap gap-2">
          {entry.link && isSafeAppRoute(entry.link.route) && (
            <Button
              size="sm"
              className="h-8 gap-1.5"
              onClick={() => {
                navigate(entry.link!.route);
                onNavigate();
              }}
            >
              {entry.link.label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
          {entry.videos?.map((v) => (
            <Button
              key={v.videoPath}
              size="sm"
              variant={openVideo === v.videoPath ? "secondary" : "outline"}
              className="h-8 gap-1.5"
              aria-expanded={openVideo === v.videoPath}
              onClick={() => setOpenVideo((cur) => (cur === v.videoPath ? null : v.videoPath))}
            >
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Ver video
            </Button>
          ))}
        </div>
      )}

      {openVideo &&
        (() => {
          const v = entry.videos?.find((x) => x.videoPath === openVideo);
          const src = tutorialMediaUrl(openVideo);
          return v && src ? (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">{v.title}</p>
              <TutorialVideo key={src} src={src} title={v.title} />
            </div>
          ) : null;
        })()}

      {canRate && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span className="mr-1">¿Te sirvió?</span>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className={cn("h-7 w-7", entry.feedback === 1 && "bg-emerald-100 text-emerald-700 hover:bg-emerald-100")}
            aria-label="Sí, me sirvió"
            aria-pressed={entry.feedback === 1}
            onClick={() => onRate(entry.id, 1)}
          >
            <ThumbsUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className={cn("h-7 w-7", entry.feedback === -1 && "bg-rose-100 text-rose-700 hover:bg-rose-100")}
            aria-label="No me sirvió"
            aria-pressed={entry.feedback === -1}
            onClick={() => onRate(entry.id, -1)}
          >
            <ThumbsDown className="h-3.5 w-3.5" />
          </Button>
          {entry.feedback === -1 && <span>Gracias, lo revisaremos.</span>}
        </div>
      )}
    </div>
  );
}

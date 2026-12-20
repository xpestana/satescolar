import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CirclePlay,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  firstStepIndex,
  isLastStep,
  tutorialMediaUrl,
} from "@/lib/tutorials/tutorialRules";
import type { Tutorial } from "@/lib/tutorials/tutorialTypes";
import { TUTORIAL_TEXTS as T } from "./tutorialTexts";
import { Mascot, type MascotPose } from "./Mascot";
import { TutorialVideo } from "./TutorialVideo";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;

interface TutorialDialogProps {
  tutorial: Tutorial;
  /** Already completed: the dialog was opened again from "Ver tutorial". */
  alreadyCompleted: boolean;
  /** Cerrar / X / Esc: shows again on the next visit unless already marked. */
  onClose: () => void;
  onSkip: () => void;
  onComplete: () => void;
}

type View = { kind: "step"; index: number } | { kind: "done" };

/**
 * The tutorial window: an intro with the mascot and the message, one view per step (video,
 * title, description) and a short "done" view after Completado.
 */
export function TutorialDialog({
  tutorial,
  alreadyCompleted,
  onClose,
  onSkip,
  onComplete,
}: TutorialDialogProps) {
  const [view, setView] = useState<View>({
    kind: "step",
    index: firstStepIndex(tutorial),
  });
  const total = tutorial.steps.length;
  const index = view.kind === "step" ? view.index : total;
  const step =
    view.kind === "step" && index >= 0 ? tutorial.steps[index] : null;
  const isIntro = view.kind === "step" && index === -1;
  const last = view.kind === "step" && isLastStep(tutorial, index);

  const pose: MascotPose =
    view.kind === "done" ? "celebrate" : isIntro ? "wave" : "point";
  const subtitle =
    view.kind === "done"
      ? T.doneSubtitle
      : step
        ? T.stepOf(index + 1, total)
        : total > 0
          ? T.introSubtitle(total)
          : T.introSubtitleNoSteps;

  const complete = () => {
    onComplete();
    setView({ kind: "done" });
  };
  const next = () =>
    last ? complete() : setView({ kind: "step", index: index + 1 });
  const previous = () =>
    setView({
      kind: "step",
      index: Math.max(firstStepIndex(tutorial), index - 1),
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="flex max-h-[100dvh] w-full max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-h-[92vh] sm:rounded-xl"
        onOpenAutoFocus={(e) => e.preventDefault()}
        data-tutorial-dialog=""
      >
        {/* Header: mascot, badge, title */}
        <div className="relative shrink-0 border-b bg-gradient-to-br from-primary/15 via-primary/5 to-background px-5 pt-5 sm:px-7 sm:pt-6">
          <div className="flex items-end gap-3 sm:gap-5">
            <Mascot
              pose={pose}
              float
              className={cn(
                "-mb-px shrink-0 transition-[height] duration-300",
                isIntro || view.kind === "done"
                  ? "h-32 sm:h-44"
                  : "h-20 sm:h-28",
              )}
            />
            <div className="min-w-0 flex-1 pb-4 pr-6">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[0.75rem] leading-4 font-medium text-primary">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {T.badge}
              </span>
              <DialogTitle className="mt-2 text-[1.125rem] leading-snug sm:text-[1.5rem]">
                {view.kind === "done"
                  ? T.doneTitle
                  : step
                    ? step.title
                    : tutorial.title}
              </DialogTitle>
              <DialogDescription className="mt-1">{subtitle}</DialogDescription>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {view.kind === "done" ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              {T.doneMessage}
            </p>
          ) : isIntro ? (
            <div className="space-y-5">
              {tutorial.message && (
                <div className="relative rounded-xl border bg-card p-4 text-sm leading-relaxed shadow-sm before:absolute before:-top-2 before:left-8 before:h-4 before:w-4 before:rotate-45 before:border-l before:border-t before:bg-card">
                  {tutorial.message}
                </div>
              )}
              {total > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-foreground">
                    {T.whatYouWillSee}
                  </h3>
                  <ol className="grid gap-2 sm:grid-cols-2">
                    {tutorial.steps.map((s, i) => (
                      <li key={s.title}>
                        <button
                          type="button"
                          onClick={() => setView({ kind: "step", index: i })}
                          className="group flex h-full w-full items-start gap-3 rounded-lg border bg-background p-3 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-[0.75rem] leading-4 font-semibold text-primary-foreground">
                            {i + 1}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-foreground">
                              {s.title}
                            </span>
                            {s.description && (
                              <span className="mt-0.5 line-clamp-2 text-[0.75rem] leading-4 text-muted-foreground">
                                {s.description}
                              </span>
                            )}
                          </span>
                          {s.videoPath && (
                            <CirclePlay
                              className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                              aria-label={T.hasVideo}
                            />
                          )}
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          ) : step ? (
            <div className="space-y-4">
              {tutorialMediaUrl(step.videoPath, SUPABASE_URL) && (
                <TutorialVideo
                  key={index}
                  src={tutorialMediaUrl(step.videoPath, SUPABASE_URL) as string}
                  title={step.title}
                />
              )}
              {step.description && (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              )}
              {step.link && (
                <Button asChild variant="outline" size="sm" className="gap-2">
                  <Link to={step.link.to} onClick={onClose}>
                    {step.link.label}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </Button>
              )}
            </div>
          ) : null}
        </div>

        {/* Footer: skip on the left, progress, navigation on the right */}
        <div className="flex shrink-0 flex-col-reverse gap-3 border-t bg-muted/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          {view.kind === "done" ? (
            <span className="hidden sm:block" />
          ) : alreadyCompleted ? (
            <Button variant="ghost" onClick={onClose}>
              {T.close}
            </Button>
          ) : (
            <Button
              variant="ghost"
              className="text-muted-foreground"
              onClick={onSkip}
            >
              {T.skip}
            </Button>
          )}

          {total > 1 && view.kind === "step" && (
            <div
              className="hidden items-center gap-1.5 sm:flex"
              aria-hidden="true"
            >
              {tutorial.steps.map((s, i) => (
                <span
                  key={s.title}
                  className={cn(
                    "h-1.5 rounded-full transition-all duration-300",
                    i === index
                      ? "w-6 bg-primary"
                      : i < index
                        ? "w-1.5 bg-primary/60"
                        : "w-1.5 bg-muted-foreground/30",
                  )}
                />
              ))}
            </div>
          )}

          <div className="flex gap-2 sm:justify-end">
            {view.kind === "done" ? (
              <Button className="flex-1 sm:flex-none" onClick={onClose}>
                {T.close}
              </Button>
            ) : (
              <>
                {index > firstStepIndex(tutorial) && (
                  <Button
                    variant="outline"
                    className="flex-1 sm:flex-none"
                    onClick={previous}
                  >
                    <ArrowLeft className="mr-1 h-4 w-4" aria-hidden="true" />
                    {T.previous}
                  </Button>
                )}
                <Button
                  className="flex-1 sm:flex-none"
                  onClick={next}
                  autoFocus
                >
                  {last ? (
                    <>
                      <Check className="mr-1 h-4 w-4" aria-hidden="true" />
                      {T.complete}
                    </>
                  ) : (
                    <>
                      {isIntro ? T.start : T.next}
                      <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

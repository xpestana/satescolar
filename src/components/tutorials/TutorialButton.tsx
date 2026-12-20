import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrentTutorial } from "./TutorialContext";
import { TUTORIAL_TEXTS as T } from "./tutorialTexts";

/** "Ver tutorial" in the top bar; only shows on screens that have a tutorial. */
export function TutorialButton() {
  const tutorial = useCurrentTutorial();
  if (!tutorial?.current) return null;

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={tutorial.openCurrent}
      className="gap-1.5 rounded-full bg-white/90 shadow-md hover:bg-white"
      aria-label={T.openButton}
      title={T.openButton}
    >
      <CircleHelp className="h-4 w-4 text-primary" aria-hidden="true" />
      <span className="hidden sm:inline">{T.openButton}</span>
    </Button>
  );
}

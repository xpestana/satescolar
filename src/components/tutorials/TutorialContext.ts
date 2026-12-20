import { createContext, useContext } from "react";
import type { Tutorial } from "@/lib/tutorials/tutorialTypes";

export interface TutorialContextValue {
  /** Tutorial of the current screen (null when it has none or the user is admin). */
  current: Tutorial | null;
  /** Opens it again from the "Ver tutorial" button. */
  openCurrent: () => void;
}

/** Provided by <TutorialProvider> in DashboardLayout. */
export const TutorialContext = createContext<TutorialContextValue | null>(null);

export function useCurrentTutorial(): TutorialContextValue | null {
  return useContext(TutorialContext);
}

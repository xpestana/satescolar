import { matchPath } from "react-router-dom";
import type {
  Tutorial,
  TutorialBillingMode,
  TutorialRole,
  TutorialStatus,
} from "./tutorialTypes";

/**
 * Tutorial videos and images live in the "tutorials/" folder of the S3 bucket, the same files for
 * dev and prod: one upload (scripts/supabase-api/upload-tutorial-media.mjs) updates both.
 */
export const TUTORIALS_MEDIA_BASE = "https://satescolar.s3.us-east-1.amazonaws.com/tutorials";

/** The tutorial of the screen at `pathname` for `role`, if there is one. Exact routes win over patterns. */
export function findTutorialForPath(
  tutorials: readonly Tutorial[],
  role: TutorialRole | null,
  pathname: string,
): Tutorial | null {
  if (!role) return null;
  const matches = tutorials.filter(
    (t) =>
      t.role === role &&
      matchPath({ path: t.route, end: true }, pathname) !== null,
  );
  if (matches.length === 0) return null;
  return (
    matches.find((t) => t.route === pathname) ??
    [...matches].sort((a, b) => a.sortOrder - b.sortOrder)[0]
  );
}

export interface AutoOpenInput {
  tutorial: Tutorial | null;
  /** What the user already did; undefined = never seen. */
  status: TutorialStatus | undefined;
  /** The statuses have loaded (never auto-open before knowing). */
  statusKnown: boolean;
  /** Closed with "Cerrar" on this visit to the screen. */
  dismissed: boolean;
  /** The screen's module is active (a locked-module overlay must not get a tutorial on top). */
  moduleAvailable: boolean;
}

/** Whether to open the tutorial by itself when the user lands on the screen. */
export function shouldAutoOpen({
  tutorial,
  status,
  statusKnown,
  dismissed,
  moduleAvailable,
}: AutoOpenInput): boolean {
  return (
    !!tutorial &&
    statusKnown &&
    status === undefined &&
    !dismissed &&
    moduleAvailable
  );
}

/**
 * Public URL of a tutorial video or image. Accepts an https URL as is, or a path inside the
 * tutorials folder on S3. Anything else (other protocols, `..`) gives null.
 */
export function tutorialMediaUrl(
  path: string | null,
  mediaBase: string = TUTORIALS_MEDIA_BASE,
): string | null {
  if (!path) return null;
  if (/^https:\/\//i.test(path)) return path;
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("/")) return null;
  const segments = path.split("/");
  if (segments.some((s) => s === "" || s === "." || s === "..")) return null;
  const base = mediaBase.replace(/\/+$/, "");
  if (!base) return null;
  return `${base}/${segments.map(encodeURIComponent).join("/")}`;
}

/** Steps of the dialog: -1 is the intro, 0..n-1 are the steps. */
export function firstStepIndex(tutorial: Tutorial): number {
  return tutorial.message || tutorial.steps.length === 0 ? -1 : 0;
}

export function isLastStep(tutorial: Tutorial, index: number): boolean {
  return index >= tutorial.steps.length - 1;
}

/** Some step only applies to one billing mode, so the school's mode must be known first. */
export function needsBillingMode(tutorial: Tutorial | null): boolean {
  return !!tutorial?.steps.some((s) => s.billingMode !== null);
}

/**
 * The tutorial as this school sees it: without the steps meant for the other billing mode.
 * While the mode is unknown (null) only the steps for every school are kept.
 */
export function tutorialForAudience(
  tutorial: Tutorial,
  billingMode: TutorialBillingMode | null,
): Tutorial {
  if (!needsBillingMode(tutorial)) return tutorial;
  return {
    ...tutorial,
    steps: tutorial.steps.filter(
      (s) => s.billingMode === null || s.billingMode === billingMode,
    ),
  };
}

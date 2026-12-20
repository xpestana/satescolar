/**
 * In-app tutorials (docs/desc/22-tutoriales.md): one per screen and role, with an optional
 * list of steps (each with a video). What the user did with each one lives in
 * `user_tutorial_status`; no row means "not seen yet".
 */

export type TutorialRole = "school" | "teacher" | "representative";
export type TutorialStatus = "completed" | "skipped";

export const TUTORIAL_ROLES: readonly TutorialRole[] = [
  "school",
  "teacher",
  "representative",
];

/** How the school bills: per student or one invoice per family (school_payment_settings). */
export type TutorialBillingMode = "student" | "family";

export interface TutorialStepLink {
  /** A path inside the app, e.g. `/pagos/configuracion`. */
  to: string;
  label: string;
}

export interface TutorialStep {
  title: string;
  description: string;
  /** Path inside the public "tutorials" bucket, or an https URL. */
  videoPath: string | null;
  /** Optional button that takes the user to another screen (e.g. where plans are created). */
  link: TutorialStepLink | null;
  /** Only for schools that bill this way; null = every school. */
  billingMode: TutorialBillingMode | null;
}

export interface Tutorial {
  id: string;
  key: string;
  role: TutorialRole;
  /** React Router pattern, e.g. `/pagos/registro` or `/teacher/materias/:assignmentId/notas`. */
  route: string;
  title: string;
  message: string;
  steps: TutorialStep[];
  moduleKey: string | null;
  sortOrder: number;
}

export function isTutorialRole(value: unknown): value is TutorialRole {
  return (
    typeof value === "string" &&
    (TUTORIAL_ROLES as readonly string[]).includes(value)
  );
}

export function isTutorialStatus(value: unknown): value is TutorialStatus {
  return value === "completed" || value === "skipped";
}

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** An in-app path: one leading "/", no protocol, no "//", no spaces and no "..". */
export function isInternalPath(value: string): boolean {
  return /^\/(?!\/)[A-Za-z0-9\-_/?=&.%]*$/.test(value) && !value.includes("..");
}

function parseLink(raw: Record<string, unknown>): TutorialStepLink | null {
  const to = text(raw.link_to);
  const label = text(raw.link_label);
  return to && label && isInternalPath(to) ? { to, label } : null;
}

function parseBillingMode(value: unknown): TutorialBillingMode | null {
  return value === "student" || value === "family" ? value : null;
}

function parseStep(raw: unknown): TutorialStep | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const title = text(r.title);
  if (!title) return null;
  const videoPath = text(r.video_path);
  return {
    title,
    description: text(r.description),
    videoPath: videoPath || null,
    link: parseLink(r),
    billingMode: parseBillingMode(r.billing_mode),
  };
}

/** Turns a `tutorials` row into a Tutorial; null when the row is not usable. */
export function parseTutorial(raw: unknown): Tutorial | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = text(r.id);
  const key = text(r.key);
  const route = text(r.route);
  const title = text(r.title);
  if (
    !id ||
    !key ||
    !title ||
    !route.startsWith("/") ||
    !isTutorialRole(r.role)
  )
    return null;
  const steps = Array.isArray(r.steps)
    ? r.steps.map(parseStep).filter((s): s is TutorialStep => s !== null)
    : [];
  return {
    id,
    key,
    role: r.role,
    route,
    title,
    message: text(r.message),
    steps,
    moduleKey: text(r.module_key) || null,
    sortOrder: typeof r.sort_order === "number" ? r.sort_order : 0,
  };
}

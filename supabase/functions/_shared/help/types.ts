// Shared types of the help chat (docs/desc/21-modulo-ia.md, etapa 2).

export type HelpRole = "school" | "teacher" | "representative";

/** One option of the sidebar menu (generated from AppSidebar.tsx). */
export interface MenuItem {
  section: string;
  label: string;
  route: string;
  permission: string | null;
  /** The option works when any of these modules is active; empty = always. */
  modules: string[];
}

/** A general guide from docs/ayuda/<role>/*.md. */
export interface StaticGuide {
  id: string;
  title: string;
  keywords: string;
  route: string | null;
  body: string;
}

export interface RoleKnowledge {
  guides: StaticGuide[];
  menu: MenuItem[];
}

export interface TutorialStep {
  title?: string;
  description?: string;
  video_path?: string | null;
  link_to?: string | null;
}

export interface TutorialRow {
  key: string;
  route: string;
  title: string;
  message: string;
  steps: TutorialStep[];
}

/** Access of the current user to a screen. */
export type ScreenAccess = "ok" | "no_permission" | "locked";

/** A piece of knowledge the retriever can hand to the model. */
export interface KnowledgeChunk {
  id: string;
  /** Screen the chunk belongs to (tutorial title) or the general guide's title. */
  screen: string;
  route: string | null;
  title: string;
  text: string;
  keywords: string;
  access: ScreenAccess;
  videoPath: string | null;
}

export const HELP_CATEGORIES = [
  "answered",
  "partial",
  "guide_missing",
  "feature_request",
  "bug",
  "out_of_scope",
  "no_access",
] as const;
export type HelpCategory = (typeof HELP_CATEGORIES)[number];

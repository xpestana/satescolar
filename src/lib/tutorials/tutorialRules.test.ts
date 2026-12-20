import { describe, expect, it } from "vitest";
import {
  findTutorialForPath,
  firstStepIndex,
  isLastStep,
  shouldAutoOpen,
  tutorialMediaUrl,
} from "./tutorialRules";
import { parseTutorial, type Tutorial } from "./tutorialTypes";

const make = (over: Partial<Tutorial> = {}): Tutorial => ({
  id: "t1",
  key: "school.welcome",
  role: "school",
  route: "/school/dashboard",
  title: "Bienvenida",
  message: "Hola",
  steps: [],
  moduleKey: null,
  sortOrder: 0,
  ...over,
});

describe("findTutorialForPath", () => {
  const welcome = make();
  const grades = make({
    id: "t2",
    key: "teacher.grades",
    role: "teacher",
    route: "/teacher/materias/:assignmentId/notas",
  });
  const subjects = make({
    id: "t3",
    key: "teacher.subjects",
    role: "teacher",
    route: "/teacher/materias",
  });

  it("finds the tutorial of the role and exact route", () => {
    expect(
      findTutorialForPath([welcome, grades], "school", "/school/dashboard")?.id,
    ).toBe("t1");
  });

  it("matches route patterns with params", () => {
    expect(
      findTutorialForPath(
        [grades, subjects],
        "teacher",
        "/teacher/materias/abc-123/notas",
      )?.id,
    ).toBe("t2");
  });

  it("does not match a prefix of another screen", () => {
    expect(
      findTutorialForPath([subjects], "teacher", "/teacher/materias/abc/notas"),
    ).toBeNull();
  });

  it("ignores other roles, admins and unknown screens", () => {
    expect(
      findTutorialForPath([welcome], "teacher", "/school/dashboard"),
    ).toBeNull();
    expect(
      findTutorialForPath([welcome], null, "/school/dashboard"),
    ).toBeNull();
    expect(
      findTutorialForPath([welcome], "school", "/pagos/registro"),
    ).toBeNull();
  });

  it("tolerates a trailing slash", () => {
    expect(
      findTutorialForPath([welcome], "school", "/school/dashboard/")?.id,
    ).toBe("t1");
  });
});

describe("shouldAutoOpen", () => {
  const base = {
    tutorial: make(),
    status: undefined,
    statusKnown: true,
    dismissed: false,
    moduleAvailable: true,
  };

  it("opens a tutorial never seen", () => {
    expect(shouldAutoOpen(base)).toBe(true);
  });

  it("stays closed once completed or skipped", () => {
    expect(shouldAutoOpen({ ...base, status: "completed" })).toBe(false);
    expect(shouldAutoOpen({ ...base, status: "skipped" })).toBe(false);
  });

  it("waits until the statuses are known", () => {
    expect(shouldAutoOpen({ ...base, statusKnown: false })).toBe(false);
  });

  it("stays closed after Cerrar on this visit, and over a locked module", () => {
    expect(shouldAutoOpen({ ...base, dismissed: true })).toBe(false);
    expect(shouldAutoOpen({ ...base, moduleAvailable: false })).toBe(false);
  });

  it("needs a tutorial", () => {
    expect(shouldAutoOpen({ ...base, tutorial: null })).toBe(false);
  });
});

describe("tutorialMediaUrl", () => {
  const url = "https://abc.supabase.co/";

  it("builds the public bucket URL and encodes segments", () => {
    expect(tutorialMediaUrl("school/welcome/01 años.mp4", url)).toBe(
      "https://abc.supabase.co/storage/v1/object/public/tutorials/school/welcome/01%20a%C3%B1os.mp4",
    );
  });

  it("keeps https URLs", () => {
    expect(tutorialMediaUrl("https://cdn.example.com/v.mp4", url)).toBe(
      "https://cdn.example.com/v.mp4",
    );
  });

  it("rejects other protocols, absolute paths and traversal", () => {
    expect(tutorialMediaUrl("javascript:alert(1)", url)).toBeNull();
    expect(tutorialMediaUrl("http://example.com/v.mp4", url)).toBeNull();
    expect(tutorialMediaUrl("/etc/passwd", url)).toBeNull();
    expect(tutorialMediaUrl("school/../secret.mp4", url)).toBeNull();
    expect(tutorialMediaUrl(null, url)).toBeNull();
    expect(tutorialMediaUrl("a.mp4", "")).toBeNull();
  });
});

describe("steps", () => {
  const steps = [
    { title: "Uno", description: "", videoPath: "a.mp4" },
    { title: "Dos", description: "", videoPath: null },
  ];

  it("starts on the intro when there is a message or no steps", () => {
    expect(firstStepIndex(make({ steps }))).toBe(-1);
    expect(firstStepIndex(make({ message: "", steps: [] }))).toBe(-1);
    expect(firstStepIndex(make({ message: "", steps }))).toBe(0);
  });

  it("knows the last step", () => {
    expect(isLastStep(make({ steps }), 0)).toBe(false);
    expect(isLastStep(make({ steps }), 1)).toBe(true);
    expect(isLastStep(make({ steps: [] }), -1)).toBe(true);
  });
});

describe("parseTutorial", () => {
  it("reads a database row", () => {
    const t = parseTutorial({
      id: "x",
      key: "school.welcome",
      role: "school",
      route: "/school/dashboard",
      title: " Hola ",
      message: null,
      steps: [
        { title: "A", description: "d", video_path: "a.mp4" },
        { title: "" },
        "bad",
      ],
      module_key: null,
      sort_order: 2,
    });
    expect(t).toEqual({
      id: "x",
      key: "school.welcome",
      role: "school",
      route: "/school/dashboard",
      title: "Hola",
      message: "",
      steps: [{ title: "A", description: "d", videoPath: "a.mp4" }],
      moduleKey: null,
      sortOrder: 2,
    });
  });

  it("rejects rows without a valid role, route or title", () => {
    expect(
      parseTutorial({
        id: "x",
        key: "k.k",
        role: "admin",
        route: "/a",
        title: "T",
      }),
    ).toBeNull();
    expect(
      parseTutorial({
        id: "x",
        key: "k.k",
        role: "school",
        route: "a",
        title: "T",
      }),
    ).toBeNull();
    expect(
      parseTutorial({
        id: "x",
        key: "k.k",
        role: "school",
        route: "/a",
        title: "",
      }),
    ).toBeNull();
    expect(parseTutorial(null)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import {
  findTutorialForPath,
  firstStepIndex,
  isLastStep,
  needsBillingMode,
  shouldAutoOpen,
  tutorialForAudience,
  tutorialMediaUrl,
} from "./tutorialRules";
import {
  isInternalPath,
  parseTutorial,
  type Tutorial,
  type TutorialStep,
} from "./tutorialTypes";

const step = (over: Partial<TutorialStep> = {}): TutorialStep => ({
  title: "Paso",
  description: "",
  videoPath: null,
  link: null,
  billingMode: null,
  ...over,
});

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
  const url = "https://media.example.com/tutorials/";

  it("builds the public URL under the media base and encodes segments", () => {
    expect(tutorialMediaUrl("school/welcome/01 años.mp4", url)).toBe(
      "https://media.example.com/tutorials/school/welcome/01%20a%C3%B1os.mp4",
    );
  });

  it("defaults to the S3 tutorials folder, the same for dev and prod", () => {
    expect(tutorialMediaUrl("school/welcome/01-anos.mp4")).toBe(
      "https://satescolar.s3.us-east-1.amazonaws.com/tutorials/school/welcome/01-anos.mp4",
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
    step({ title: "Uno", videoPath: "a.mp4" }),
    step({ title: "Dos" }),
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
      steps: [
        {
          title: "A",
          description: "d",
          videoPath: "a.mp4",
          link: null,
          billingMode: null,
        },
      ],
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

describe("step links and billing mode", () => {
  it("reads an in-app link and the billing mode of a step", () => {
    const t = parseTutorial({
      id: "x",
      key: "school.pagos-registro",
      role: "school",
      route: "/pagos/registro",
      title: "Registro",
      steps: [
        {
          title: "Plan",
          link_to: "/pagos/configuracion?tab=planes",
          link_label: "Ir a Configuración de pagos",
          billing_mode: "family",
        },
        { title: "Malo", link_to: "https://evil.example", link_label: "x" },
        { title: "Raro", billing_mode: "otro" },
      ],
    });
    expect(t?.steps.map((s) => [s.link, s.billingMode])).toEqual([
      [
        {
          to: "/pagos/configuracion?tab=planes",
          label: "Ir a Configuración de pagos",
        },
        "family",
      ],
      [null, null],
      [null, null],
    ]);
  });

  it("accepts only paths inside the app", () => {
    expect(isInternalPath("/pagos/configuracion")).toBe(true);
    expect(isInternalPath("/pagos?tab=planes")).toBe(true);
    for (const bad of [
      "//evil.example",
      "https://evil.example",
      "javascript:alert(1)",
      "/a/../b",
      "/a b",
      "pagos",
      "",
    ])
      expect(isInternalPath(bad)).toBe(false);
  });

  it("keeps only the steps for the school's billing mode", () => {
    const t = make({
      steps: [
        step({ title: "Todos" }),
        step({ title: "Estudiante", billingMode: "student" }),
        step({ title: "Familia", billingMode: "family" }),
      ],
    });
    expect(needsBillingMode(t)).toBe(true);
    const titles = (mode: "student" | "family" | null) =>
      tutorialForAudience(t, mode).steps.map((s) => s.title);
    expect(titles("student")).toEqual(["Todos", "Estudiante"]);
    expect(titles("family")).toEqual(["Todos", "Familia"]);
    expect(titles(null)).toEqual(["Todos"]);
  });

  it("leaves tutorials without mode-specific steps untouched", () => {
    const t = make({ steps: [step()] });
    expect(needsBillingMode(t)).toBe(false);
    expect(needsBillingMode(null)).toBe(false);
    expect(tutorialForAudience(t, null)).toBe(t);
  });
});

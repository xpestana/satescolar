import { describe, expect, it } from "vitest";
import {
  asksAboutForbidden,
  buildChunks,
  entryRoute,
  greetingName,
  menuByRoute,
  retrieve,
  routeMatches,
  screenAccess,
  stem,
  type UserAccess,
} from "./knowledge";
import { buildMessages, finalizeAnswer, menuIndex, noAccessAnswer, OUT_OF_SCOPE_ANSWER, parseModelAnswer } from "./prompt";
import type { MenuItem, TutorialRow } from "./types";

const menu: MenuItem[] = [
  { section: "Pagos", label: "Registro de Pagos", route: "/pagos/registro", permission: "payments.register", modules: ["payments"] },
  { section: "Pagos", label: "Config. Pagos", route: "/pagos/configuracion", permission: "payments.config", modules: ["payments"] },
  { section: "Comunidad Escolar", label: "Familias", route: "/registros/familias", permission: "families.view", modules: [] },
];

const tutorials: TutorialRow[] = [
  {
    key: "school.pagos-registro",
    route: "/pagos/registro",
    title: "Registro de Pagos",
    message: "Aquí registras lo que pagan las familias.",
    steps: [
      { title: "¿Cómo registro un pago?", description: "Busca la familia, pulsa «Pago» y marca las cuotas.", video_path: "school/p/01.mp4" },
      { title: "¿Cómo exonero una cuota?", description: "Pulsa «Exonerar» en la cuota y escribe el motivo.", video_path: "school/p/04.mp4" },
      { title: "¿Cómo creo un plan?", description: "Los planes se arman en Configuración de Pagos.", link_to: "/pagos/configuracion" },
    ],
  },
  {
    key: "school.familias",
    route: "/registros/familias",
    title: "Familias",
    message: "Aquí registras a las familias.",
    steps: [{ title: "¿Cómo registro una familia nueva?", description: "Pulsa «Nueva familia».", video_path: "school/f/01.mp4" }],
  },
];

const owner: UserAccess = { isOwner: true, permissions: new Set(), activeModules: new Set(["payments"]) };
const clerk: UserAccess = { isOwner: false, permissions: new Set(["families.view"]), activeModules: new Set() };

describe("screenAccess", () => {
  it("owners pass permissions but not inactive modules", () => {
    expect(screenAccess(menu[0], owner)).toBe("ok");
    expect(screenAccess(menu[0], { ...owner, activeModules: new Set() })).toBe("locked");
  });
  it("a sub-user without the permission gets no_permission", () => {
    expect(screenAccess(menu[0], clerk)).toBe("no_permission");
    expect(screenAccess(menu[2], clerk)).toBe("ok");
  });
});

describe("stem", () => {
  it("joins common Spanish forms", () => {
    expect(stem("pagos")).toBe(stem("pagar"));
    expect(stem("registro")).toBe(stem("registrar"));
  });
});

describe("retrieve", () => {
  const chunks = buildChunks(tutorials, [], menu, owner);

  it("finds the step that answers the question", () => {
    const got = retrieve(chunks, { question: "como exonero una cuota?" });
    expect(got[0].id).toBe("school.pagos-registro#2");
  });

  it("adds the overview of the current screen for '¿qué hago aquí?'", () => {
    const got = retrieve(chunks, { question: "¿qué hago aquí?", currentRoute: "/registros/familias" });
    expect(got.map((c) => c.id)).toContain("school.familias");
  });

  it("uses the step's link as its route", () => {
    expect(chunks.find((c) => c.id === "school.pagos-registro#3")?.route).toBe("/pagos/configuracion");
  });
});

describe("menuIndex", () => {
  it("marks screens the user can't use", () => {
    const text = menuIndex(menu, clerk);
    expect(text).not.toContain("Registro de Pagos");
    expect(text).toContain("Familias (/registros/familias);".replace(";", ""));
  });
});

describe("parseModelAnswer", () => {
  it("reads JSON, also inside code fences", () => {
    const a = parseModelAnswer('```json\n{"answer":"Hola","category":"answered","route":"/pagos","sources":["x"]}\n```');
    expect(a).toEqual({ answer: "Hola", category: "answered", route: "/pagos", sources: ["x"] });
  });
  it("never shows cut-off JSON, rescues the answer", () => {
    expect(parseModelAnswer('{\n  "answer": "Solo puedo ayudarte.",\n  "category": "out_of').answer).toBe("Solo puedo ayudarte.");
    expect(parseModelAnswer('{\n  "category": "out_of').answer).toBe("");
  });
  it("removes a classification written into the text", () => {
    expect(parseModelAnswer('{"answer":"Escríbenos por WhatsApp.\n\ncategory: bug","category":"bug","route":null,"sources":[]}').answer)
      .toBe("Escríbenos por WhatsApp.");
  });
  it("removes 'clasifiqué tu solicitud…' sentences", () => {
    expect(parseModelAnswer('{"answer":"No la tenemos. Clasifiqué tu solicitud como petición.","category":"feature_request","route":null,"sources":[]}').answer)
      .toBe("No la tenemos.");
  });
  it("adds the whole best screen so follow-ups find their step", () => {
    const chunks = buildChunks(tutorials, [], menu, owner);
    const ids = retrieve(chunks, { question: "registro un pago", limit: 1 }).map((c) => c.id);
    expect(ids).toContain("school.pagos-registro#2");
  });
  it("treats plain text as the answer", () => {
    expect(parseModelAnswer("Solo texto").answer).toBe("Solo texto");
  });
  it("drops routes that are not app paths", () => {
    expect(parseModelAnswer('{"answer":"a","category":"answered","route":"https://evil.example","sources":[]}').route).toBeNull();
  });
});

describe("finalizeAnswer", () => {
  const chunks = buildChunks(tutorials, [], menu, owner);
  const given = retrieve(chunks, { question: "registrar pago" });

  it("keeps a real route and the cited videos", () => {
    const out = finalizeAnswer(
      { answer: "Pasos…", category: "answered", route: "/pagos/registro", sources: ["school.pagos-registro#1", "inventado"] },
      given, menu, owner,
    );
    expect(out.link).toEqual({ route: "/pagos/registro", label: "Ir a Registro de Pagos" });
    expect(out.videos).toEqual([{ title: "¿Cómo registro un pago?", videoPath: "school/p/01.mp4" }]);
    expect(out.sources).toEqual(["school.pagos-registro#1"]);
  });

  it("drops invented routes", () => {
    const out = finalizeAnswer({ answer: "x", category: "answered", route: "/inventada", sources: [] }, given, menu, owner);
    expect(out.link).toBeNull();
  });

  it("gives no button to a screen without permission", () => {
    const clerkChunks = buildChunks(tutorials, [], menu, clerk);
    const out = finalizeAnswer(
      { answer: "Pide permiso", category: "answered", route: "/pagos/registro", sources: ["school.pagos-registro#1"] },
      clerkChunks, menu, clerk,
    );
    expect(out.link).toBeNull();
    expect(out.videos).toEqual([]);
  });

  it("always tells a user without permission to ask the owner", () => {
    const clerkChunks = buildChunks(tutorials, [], menu, clerk);
    const out = finalizeAnswer(
      { answer: "Pulsa «Exonerar».", category: "answered", route: null, sources: ["school.pagos-registro#2"] },
      clerkChunks, menu, clerk,
    );
    expect(out.answer).toContain("Usuarios y Permisos");
  });

  it("gives no button for something SAT Escolar doesn't have, and mentions WhatsApp", () => {
    const out = finalizeAnswer(
      { answer: "SAT Escolar todavía no tiene la planilla 31070.", category: "feature_request", route: "/planillas", sources: ["school.pagos-registro#1"] },
      given, menu, owner,
    );
    expect(out.link).toBeNull();
    expect(out.videos).toEqual([]);
    expect(out.answer).toContain("WhatsApp");
  });

  it("answers off-topic questions with the fixed text", () => {
    const out = finalizeAnswer({ answer: "Una receta…", category: "out_of_scope", route: "/pagos", sources: [] }, given, menu, owner);
    expect(out).toMatchObject({ answer: OUT_OF_SCOPE_ANSWER, link: null, videos: [] });
  });
});

describe("permissions first", () => {
  it("detects a question about a screen the user can't use", () => {
    const chunks = buildChunks(tutorials, [], menu, clerk);
    expect(asksAboutForbidden(chunks, { question: "¿Cómo exonero una cuota?" })).toBe(true);
    expect(asksAboutForbidden(chunks, { question: "¿Cómo registro una familia nueva?" })).toBe(false);
  });
  it("the owner is never blocked", () => {
    const chunks = buildChunks(tutorials, [], menu, owner);
    expect(asksAboutForbidden(chunks, { question: "¿Cómo exonero una cuota?" })).toBe(false);
  });
});

describe("greetingName", () => {
  it("uses the first name of the profile", () => {
    expect(greetingName("xavier pestana", "x@y.com")).toBe("Xavier");
  });
  it("falls back to the e-mail", () => {
    expect(greetingName(null, "sol.martinez@colegio.com")).toBe("Sol");
    expect(greetingName("", "coord2@email.com")).toBe("Coord");
    expect(greetingName(null, null)).toBeNull();
  });
  it("skips generic mailboxes", () => {
    expect(greetingName(null, "school@email.com")).toBeNull();
    expect(greetingName(null, "info@colegio.com")).toBeNull();
  });
});

describe("teachers and representatives", () => {
  const teacherMenu: MenuItem[] = [
    { section: "Académico", label: "Áreas", route: "/teacher/materias", permission: null, modules: [] },
    { section: "Académico", label: "Aula Virtual", route: "/teacher/aula-virtual", permission: null, modules: ["virtual_classroom"] },
  ];
  const teacher: UserAccess = { role: "teacher", isOwner: false, permissions: new Set(), activeModules: new Set() };
  const notas: TutorialRow = {
    key: "teacher.notas", role: "teacher", route: "/teacher/materias/:assignmentId/notas", title: "Registro de Notas",
    message: "Aquí cargas las notas.", steps: [{ title: "¿Cómo cargo una nota?", description: "Escribe la nota en la casilla.", video_path: "teacher/notas/01.mp4" }],
  } as TutorialRow;

  it("matches routes with ids", () => {
    expect(routeMatches("/teacher/materias/:assignmentId/notas", "/teacher/materias/abc-123/notas")).toBe(true);
    expect(routeMatches("/teacher/materias/:assignmentId/notas", "/teacher/materias")).toBe(false);
  });

  it("links nested screens to the menu entry they open from", () => {
    const by = menuByRoute(teacherMenu);
    expect(entryRoute("/teacher/materias/:assignmentId/notas", by)).toBe("/teacher/materias");
    const repBy = menuByRoute([{ section: "", label: "Estudiantes", route: "/representative/estudiantes", permission: null, modules: [] }]);
    expect(entryRoute("/representative/estudiante/:studentId/notas", repBy)).toBe("/representative/estudiantes");
    expect(entryRoute("/representative/aula-virtual/:studentId", repBy)).toBe("/representative/estudiantes");
    const chunks = buildChunks([notas], [], teacherMenu, teacher);
    expect(chunks.every((c) => c.route === "/teacher/materias")).toBe(true);
    expect(chunks[0].title).toContain("se abre desde Académico → Áreas");
  });

  it("hides modules the school doesn't have (teachers don't see locked items)", () => {
    expect(screenAccess(teacherMenu[1], teacher)).toBe("no_permission");
    expect(screenAccess(teacherMenu[1], { ...teacher, role: "school" })).toBe("locked");
    expect(menuIndex(teacherMenu, teacher)).not.toContain("Aula Virtual");
  });

  it("uses the role's texts: no WhatsApp sales, ask the school", () => {
    expect(noAccessAnswer("teacher")).toContain("coordinación");
    expect(noAccessAnswer("representative")).toContain("secretaría");
    const sys = buildMessages({ question: "x", history: [], menu: teacherMenu, chunks: [], user: teacher, currentRoute: null, currentScreen: null })[0].content;
    expect(sys).toContain("Hablas con un docente");
    expect(sys).not.toContain("412-0743558");
    expect(sys).not.toContain("[BLOQUEADO]");
    const out = finalizeAnswer({ answer: "SAT Escolar no tiene eso.", category: "feature_request", route: null, sources: [] }, [], teacherMenu, teacher);
    expect(out.answer).toContain("sugerencia");
    expect(out.answer).not.toMatch(/whatsapp/i);
    const na = finalizeAnswer({ answer: "Eso lo maneja el colegio.", category: "no_access", route: "/teacher/materias", sources: [] }, [], teacherMenu, teacher);
    expect(na.link).toBeNull();
    expect(na.answer).not.toContain("sugerencia");
  });
});

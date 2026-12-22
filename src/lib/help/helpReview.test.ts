import { describe, expect, it } from "vitest";
import {
  filterQuestions,
  groupQuestions,
  isSameTopic,
  previousQuestions,
  REVIEW_VIEWS,
  summarizeQuestions,
  usedSources,
  type HelpQuestion,
} from "./helpReview";

let n = 0;
const q = (over: Partial<HelpQuestion>): HelpQuestion => {
  n += 1;
  return {
    id: `q${n}`,
    conversationId: `c${n}`,
    schoolId: "s1",
    schoolName: "Colegio Uno",
    role: "school",
    route: "/pagos",
    question: "¿Cómo exonero un mes?",
    answer: "",
    category: "guide_missing",
    sources: [],
    feedback: null,
    reviewStatus: "new",
    createdAt: `2026-12-22T10:00:${String(n).padStart(2, "0")}Z`,
    ...over,
  };
};

describe("isSameTopic", () => {
  it("matches similar wording, ignoring accents and small words", () => {
    expect(isSameTopic("¿Cómo exonero un mes?", "como exonerar el mes")).toBe(true);
    expect(isSameTopic("¿Cómo exonero un mes?", "¿Dónde veo las asistencias?")).toBe(false);
  });
  it("keeps different numbers apart", () => {
    expect(isSameTopic("imprimir planilla resumen final 31070", "imprimir planilla resumen final 31059")).toBe(false);
  });
  it("doesn't join questions made only of common words", () => {
    expect(isSameTopic("¿y cómo?", "¿qué es esto?")).toBe(false);
  });
});

describe("groupQuestions", () => {
  it("counts questions and schools, the most asked first, and separates roles", () => {
    const groups = groupQuestions([
      q({ question: "¿Dónde está el carnet?" }),
      q({}),
      q({ question: "exonerar mes", schoolId: "s2" }),
      q({ role: "representative" }),
    ]);
    expect(groups.map((g) => g.items.length)).toEqual([2, 1, 1]);
    expect(groups[0].schoolCount).toBe(2);
    expect(groups[0].title).toBe("exonerar mes");
  });
  it("handles an empty list", () => expect(groupQuestions([])).toEqual([]));
});

describe("filters and summary", () => {
  it("includes answered questions with 👎 among the gaps", () => {
    expect(REVIEW_VIEWS.gaps.matches(q({ category: "answered", feedback: -1 }))).toBe(true);
    expect(REVIEW_VIEWS.gaps.matches(q({ category: "answered" }))).toBe(false);
    expect(REVIEW_VIEWS.gaps.matches(q({ category: "out_of_scope" }))).toBe(false);
  });
  it("filters by status, role and text without accents", () => {
    const list = [q({}), q({ reviewStatus: "documented" }), q({ role: "teacher" })];
    expect(filterQuestions(list, { status: "new", role: "school", search: "EXONERO" })).toHaveLength(1);
    expect(filterQuestions(list, { status: "any", role: "any", search: "" })).toHaveLength(3);
  });
  it("leaves off-topic and limits out of the answered percentage", () => {
    const s = summarizeQuestions([
      q({ category: "answered", feedback: 1 }),
      q({ category: "out_of_scope" }),
      q({ category: "limited" }),
      q({}),
    ]);
    expect(s).toEqual({ total: 4, pendingGaps: 1, answeredPercent: 50, liked: 1, disliked: 0 });
    expect(summarizeQuestions([]).answeredPercent).toBeNull();
  });
});

it("finds the previous question of the conversation", () => {
  const first = q({ conversationId: "x", question: "¿Cómo registro un pago?" });
  const second = q({ conversationId: "x", question: "¿y cómo lo anulo?" });
  const map = previousQuestions([second, first]);
  expect(map.get(second.id)).toBe("¿Cómo registro un pago?");
  expect(map.has(first.id)).toBe(false);
});

it("lists only the guides the answer used", () => {
  expect(usedSources(["*school.pagos#1", "school.notas"])).toEqual(["school.pagos#1"]);
});

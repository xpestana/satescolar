import { describe, expect, it } from "vitest";
import {
  buildHistory,
  cleanAnswerText,
  isHelpChatRole,
  hasRateWidget,
  isSafeAppRoute,
  lastTopicRoute,
  suggestionsFor,
  type HelpChatEntry,
} from "./helpChat";

const entries: HelpChatEntry[] = [
  { id: "1", role: "user", text: "¿Cómo registro un pago?" },
  { id: "2", role: "assistant", text: "Pasos…", link: { route: "/pagos/registro", label: "Ir" } },
  { id: "3", role: "user", text: "¿y un abono?" },
  { id: "4", role: "assistant", text: "Sin conexión", failed: true },
];

describe("helpChat", () => {
  it("only school has the chat for now", () => {
    expect(isHelpChatRole("school")).toBe(true);
    expect(isHelpChatRole("representative")).toBe(true);
    expect(isHelpChatRole("teacher")).toBe(true);
    expect(isHelpChatRole("admin")).toBe(false);
    expect(isHelpChatRole(null)).toBe(false);
  });

  it("sends the recent turns without failed ones", () => {
    expect(buildHistory(entries).map((h) => h.content)).toEqual(["¿Cómo registro un pago?", "Pasos…", "¿y un abono?"]);
  });

  it("remembers the screen of the last answer", () => {
    expect(lastTopicRoute(entries)).toBe("/pagos/registro");
    expect(lastTopicRoute([])).toBeNull();
  });

  it("cleans markdown bold and bullets", () => {
    expect(cleanAnswerText("**Paso 1**\n- uno\n* dos")).toBe("Paso 1\n• uno\n• dos");
  });

  it("accepts only in-app routes", () => {
    expect(isSafeAppRoute("/pagos")).toBe(true);
    expect(isSafeAppRoute("//evil.example")).toBe(false);
    expect(isSafeAppRoute("https://evil.example")).toBe(false);
  });

  it("suggests the screen's questions, or general ones", () => {
    expect(suggestionsFor(["¿Cómo registro un pago?", "Intro"])).toEqual(["¿Cómo registro un pago?"]);
    expect(suggestionsFor([])).toHaveLength(3);
  });

  it("knows the screens with the exchange-rate box", () => {
    expect(hasRateWidget("/pagos/registro")).toBe(true);
    expect(hasRateWidget("/school/dashboard")).toBe(false);
  });
});

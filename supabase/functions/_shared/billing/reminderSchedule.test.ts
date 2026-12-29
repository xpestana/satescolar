import { describe, expect, it } from "vitest";
import {
  effectiveReminderDays,
  formatReminderDays,
  isReminderDay,
  normalizeReminderDays,
} from "./reminderSchedule";

const GENERAL = [15, 19, 22, 26];

describe("effectiveReminderDays", () => {
  it("uses the general days when the client has none of its own", () => {
    expect(effectiveReminderDays(null, GENERAL)).toEqual({ days: GENERAL, custom: false });
    expect(effectiveReminderDays(undefined, GENERAL).custom).toBe(false);
  });

  it("uses the client's own days, sorted and without duplicates", () => {
    expect(effectiveReminderDays([20, 5, 5], GENERAL)).toEqual({ days: [5, 20], custom: true });
  });

  it("an empty list of its own means no automatic reminders for that client", () => {
    expect(effectiveReminderDays([], GENERAL)).toEqual({ days: [], custom: true });
  });
});

describe("isReminderDay", () => {
  it("checks today against the effective days", () => {
    expect(isReminderDay(15, null, GENERAL)).toBe(true);
    expect(isReminderDay(15, [5, 20], GENERAL)).toBe(false);
    expect(isReminderDay(5, [5, 20], GENERAL)).toBe(true);
  });
});

describe("normalizeReminderDays", () => {
  it("drops days outside 1–28", () => {
    expect(normalizeReminderDays([0, 1, 28, 29, 31, 2.5])).toEqual([1, 28]);
  });
});

describe("formatReminderDays", () => {
  it("joins the Spanish way", () => {
    expect(formatReminderDays([26, 15])).toBe("15 y 26");
    expect(formatReminderDays(GENERAL)).toBe("15, 19, 22 y 26");
    expect(formatReminderDays([5])).toBe("5");
  });
});

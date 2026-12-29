/**
 * Which days of the month a client receives the automatic payment reminder (pure).
 * Every client uses the platform's general days unless the admin set days of its own
 * (`client_accounts.reminder_days`, null = general days).
 */

export const MAX_REMINDER_DAY = 28;

export function normalizeReminderDays(days: readonly number[] | null | undefined): number[] {
  return [...new Set((days ?? []).map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= MAX_REMINDER_DAY))].sort(
    (a, b) => a - b,
  );
}

export interface EffectiveReminderDays {
  days: number[];
  /** true when the client has days of its own instead of the general ones. */
  custom: boolean;
}

export function effectiveReminderDays(
  accountDays: readonly number[] | null | undefined,
  defaultDays: readonly number[],
): EffectiveReminderDays {
  if (accountDays == null) return { days: normalizeReminderDays(defaultDays), custom: false };
  return { days: normalizeReminderDays(accountDays), custom: true };
}

export function isReminderDay(
  day: number,
  accountDays: readonly number[] | null | undefined,
  defaultDays: readonly number[],
): boolean {
  return effectiveReminderDays(accountDays, defaultDays).days.includes(day);
}

/** "15", "15 y 26", "5, 15 y 26" */
export function formatReminderDays(days: readonly number[]): string {
  const list = normalizeReminderDays(days).map(String);
  if (list.length <= 1) return list.join("");
  return `${list.slice(0, -1).join(", ")} y ${list[list.length - 1]}`;
}

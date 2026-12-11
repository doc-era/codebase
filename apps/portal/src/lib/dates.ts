/** Fallback for displaying instants while the organization's time zone is still loading. */
export const DEFAULT_TIME_ZONE = "America/Sao_Paulo";

/**
 * The API's due-date calendar: it decides "overdue", reminders and the request due check in
 * São Paulo, whatever the organization's time zone. Day counts for due dates use it too, so
 * the portal and the API agree on what "today" is. The org zone is only for displaying instants.
 */
export const DUE_CALENDAR_TIME_ZONE = DEFAULT_TIME_ZONE;

/** Today on the API's due-date calendar (São Paulo), `YYYY-MM-DD`. */
export function dueToday(now: Date = new Date()): string {
  return todayIn(DUE_CALENDAR_TIME_ZONE, now);
}

/** The day of an instant on the API's due-date calendar (São Paulo), `YYYY-MM-DD`. */
export function dueDayOf(iso: string): string {
  return dayIn(iso, DUE_CALENDAR_TIME_ZONE);
}
const DEFAULT_LOCALE = "pt-BR";

/** Today's calendar day in `timeZone` as `YYYY-MM-DD`. */
export function todayIn(timeZone: string = DEFAULT_TIME_ZONE, now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone });
}

/** The calendar day of an instant (ISO timestamp) in `timeZone`, as `YYYY-MM-DD`. */
export function dayIn(iso: string, timeZone: string = DEFAULT_TIME_ZONE): string {
  return todayIn(timeZone, new Date(iso));
}

function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Whole days from `from` to `to` (both `YYYY-MM-DD`); negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

/** `YYYY-MM-DD` → "10/12/2026" (pt-BR) or "12/10/2026" (en), without any timezone shift. */
export function formatDay(date: string, locale: string = DEFAULT_LOCALE): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(Date.UTC(y, m - 1, d));
}

/** Arguments of the `portal.tasks.due` message for a day count that is not overdue-by-badge. */
export function dueArgs(days: number): { state: "overdue" | "today" | "tomorrow" | "later"; n: number } {
  if (days < 0) return { state: "overdue", n: -days };
  if (days === 0) return { state: "today", n: 0 };
  if (days === 1) return { state: "tomorrow", n: 1 };
  return { state: "later", n: days };
}

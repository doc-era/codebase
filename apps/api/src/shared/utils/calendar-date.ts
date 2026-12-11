import type { Locale } from '@doc-era/i18n';
import { formatDate } from '@doc-era/i18n/format';

/**
 * Calendar days as 'YYYY-MM-DD' strings, independent of the server's time
 * zone (the API runs in UTC; users are in Brazil).
 */
export const APP_TIME_ZONE = 'America/Sao_Paulo';

const formatters = new Map<string, Intl.DateTimeFormat>();

/** The calendar day (YYYY-MM-DD) of `date` in `timeZone`. */
export function calendarDate(date: Date, timeZone = APP_TIME_ZONE): string {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    // en-CA formats as YYYY-MM-DD
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter.format(date);
}

/** `day` plus `days` calendar days. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

/**
 * The `count` months (YYYY-MM) ending with the month of `day`, oldest first.
 */
export function lastMonths(day: string, count: number): string[] {
  const [year, month] = day.split('-').map(Number);
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1))
      .toISOString()
      .slice(0, 7),
  );
}

/**
 * A calendar day (YYYY-MM-DD) as dd/mm/yyyy (pt-BR) or mm/dd/yyyy (en). The
 * day is read as UTC midnight and formatted in UTC, so it never shifts.
 */
export function formatCalendarDay(day: string, locale: Locale): string {
  return formatDate(`${day}T00:00:00Z`, locale, {
    timeZone: 'UTC',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

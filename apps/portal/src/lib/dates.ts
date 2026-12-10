const TZ = "America/Sao_Paulo";
const DEFAULT_LOCALE = "pt-BR";

/** Today's calendar day in São Paulo as `YYYY-MM-DD` (the day the API uses for "overdue"). */
export function todayInSaoPaulo(now: Date = new Date(), timeZone: string = TZ): string {
  return now.toLocaleDateString("en-CA", { timeZone });
}

/** The São Paulo calendar day of an instant (ISO timestamp) as `YYYY-MM-DD`. */
export function saoPauloDay(iso: string, timeZone: string = TZ): string {
  return todayInSaoPaulo(new Date(iso), timeZone);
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

/** "Atrasada" is a separate badge; this is the label for a day count that is not overdue. */
export function dueLabel(days: number): string {
  if (days < 0) return `Venceu há ${-days} ${-days === 1 ? "dia" : "dias"}`;
  if (days === 0) return "Vence hoje";
  if (days === 1) return "Vence amanhã";
  return `Vence em ${days} dias`;
}

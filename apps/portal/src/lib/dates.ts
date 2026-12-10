const TZ = "America/Sao_Paulo";

/** Today's calendar day in São Paulo as `YYYY-MM-DD` (the day the API uses for "overdue"). */
export function todayInSaoPaulo(now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: TZ });
}

/** The São Paulo calendar day of an instant (ISO timestamp) as `YYYY-MM-DD`. */
export function saoPauloDay(iso: string): string {
  return todayInSaoPaulo(new Date(iso));
}

function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Whole days from `from` to `to` (both `YYYY-MM-DD`); negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

/** `YYYY-MM-DD` → "10/12/2026" without any timezone shift. */
export function formatDay(date: string): string {
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

/** "Atrasada" is a separate badge; this is the label for a day count that is not overdue. */
export function dueLabel(days: number): string {
  if (days < 0) return `Venceu há ${-days} ${-days === 1 ? "dia" : "dias"}`;
  if (days === 0) return "Vence hoje";
  if (days === 1) return "Vence amanhã";
  return `Vence em ${days} dias`;
}

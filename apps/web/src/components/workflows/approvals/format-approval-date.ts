import { format, type Locale } from "date-fns";

/** Date and time joined by a space (no comma), e.g. "11/12/2026 14:30" in pt-BR. */
export function formatApprovalDateTime(value: string | Date, locale: Locale): string {
  const date = new Date(value);
  return `${format(date, "P", { locale })} ${format(date, "p", { locale })}`;
}

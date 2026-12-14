import { formatInteger } from "@/lib/format";
import type { Translate } from "@/i18n/translate";

/** 1284 -> "1.284" (pt-BR) / "1,284" (en) */
export function formatCount(value: number, locale: string) {
  return formatInteger(value, locale);
}

/** Bytes with the locale's decimal separator: 13314398617 -> "12,4 GB" (pt-BR) / "12.4 GB" (en) */
export function formatStorage(bytes: number, locale: string) {
  if (!bytes) return "0 MB";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value)} ${units[i]}`;
}

/** "Venceu há 3 dias" / "Venceu ontem" / "Vence hoje" / "Amanhã" / "Em 5 dias" (and English equivalents). */
export function describeDaysUntil(t: Translate, daysUntil: number) {
  const kind = daysUntil < 0 ? "overdue" : daysUntil === 0 ? "today" : daysUntil === 1 ? "tomorrow" : "upcoming";
  return t("org.home.relative", { kind, days: Math.abs(daysUntil) });
}

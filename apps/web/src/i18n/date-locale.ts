import { useLocale } from "next-intl";
import type { Locale as DateFnsLocale } from "date-fns";
import { enUS, ptBR } from "date-fns/locale";
import type { Locale } from "@doc-era/i18n";

const dateFnsLocales: Record<Locale, DateFnsLocale> = {
  "pt-BR": ptBR,
  en: enUS,
};

/** date-fns locale for helpers outside components (pass the app locale in). */
export function dateFnsLocaleFor(locale: Locale): DateFnsLocale {
  return dateFnsLocales[locale] ?? ptBR;
}

/** date-fns locale matching the active UI language. */
export function useDateFnsLocale(): DateFnsLocale {
  return dateFnsLocaleFor(useLocale());
}

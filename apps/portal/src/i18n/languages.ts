import type { Locale, MessageKey } from "@doc-era/i18n";

/**
 * Every supported locale with its label key. Typed as Record<Locale, ...> so a
 * new locale fails type-check here until it gets an entry (and it keeps
 * `@doc-era/i18n`, which bundles every catalog, out of the client bundle).
 */
export const languageLabels: Record<Locale, MessageKey> = {
  "pt-BR": "common.languages.pt-BR",
  en: "common.languages.en",
};

export const supportedLocales = Object.keys(languageLabels) as Locale[];

export function isSupportedLocale(value: unknown): value is Locale {
  return typeof value === "string" && (supportedLocales as string[]).includes(value);
}

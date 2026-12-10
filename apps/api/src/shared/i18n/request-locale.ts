import { Locale, negotiateAcceptLanguage, resolveLocale } from '@doc-era/i18n';

/** Locale of the caller, from the `Accept-Language` header (default pt-BR). */
export function requestLocale(req: { headers: Record<string, any> }): Locale {
  return resolveLocale(negotiateAcceptLanguage(req.headers['accept-language']));
}

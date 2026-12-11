import type { Locale } from "@doc-era/i18n";

/** Read by src/i18n/request.ts on every request (no locale in URLs). */
export const LOCALE_COOKIE = "NEXT_LOCALE";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** True when this browser already has a stored UI language. */
export function hasLocaleCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((part) => part.trim().startsWith(`${LOCALE_COOKIE}=`));
}

/**
 * Stores the UI language; call `router.refresh()` afterwards to re-render.
 * Host-only on purpose (no Domain attribute): each organization's portal host
 * keeps its own language, like the session cookies.
 */
export function setLocaleCookie(locale: Locale): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${encodeURIComponent(locale)}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure}`;
}

/** The locale the page was rendered in (the root layout sets `<html lang>`). */
export function getDocumentLocale(): string | null {
  if (typeof document === "undefined") return null;
  return document.documentElement.lang || null;
}

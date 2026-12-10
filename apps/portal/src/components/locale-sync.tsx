"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { isSupportedLocale } from "@/i18n/languages";
import { hasLocaleCookie, setLocaleCookie } from "@/i18n/locale-cookie";

/**
 * Stores `language` (the customer's own, or the organization's default) in the
 * NEXT_LOCALE cookie and re-renders when it differs from the page's locale.
 * With `onlyWithoutCookie` it never overrides a language this browser already
 * chose (pre-login screens). Runs at most once per value, so a cookie that
 * cannot be written never turns into a refresh loop.
 */
export function useLocaleSync(language: string | null | undefined, onlyWithoutCookie = false) {
  const locale = useLocale();
  const router = useRouter();
  const synced = useRef<string | null>(null);

  useEffect(() => {
    if (!language || !isSupportedLocale(language) || synced.current === language) return;
    if (onlyWithoutCookie && hasLocaleCookie()) return;
    synced.current = language;
    if (language === locale && hasLocaleCookie()) return;
    setLocaleCookie(language);
    if (language !== locale) router.refresh();
  }, [language, locale, onlyWithoutCookie, router]);
}

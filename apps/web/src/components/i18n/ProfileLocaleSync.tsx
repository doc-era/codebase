"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useProfileQuery } from "@/hooks/api/auth/profile.query";
import { useCurrentUser } from "@/hooks/use-current-user";
import { setLocaleCookie } from "@/i18n/locale-cookie";

/**
 * The account's language (set on another device, or at signup) wins over this
 * browser's NEXT_LOCALE cookie: when they differ, store it and re-render.
 * Runs at most once per language value, so a cookie that cannot be written
 * never turns into a refresh loop.
 */
export function ProfileLocaleSync() {
  const locale = useLocale();
  const router = useRouter();
  const hasUser = !!useCurrentUser();
  const { data: profile } = useProfileQuery(hasUser);
  const synced = useRef<string | null>(null);

  const language = profile?.language;
  useEffect(() => {
    if (!language || language === locale || synced.current === language) return;
    synced.current = language;
    setLocaleCookie(language);
    router.refresh();
  }, [language, locale, router]);

  return null;
}

"use client";

import { useCallback, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePortalMe } from "@/hooks/use-portal-me";
import { DEFAULT_TIME_ZONE, dayIn, dueArgs, dueDayOf, dueToday, formatDay } from "@/lib/dates";
import { fileTypeKey, formatFileSize } from "@/lib/format";

/**
 * Dates and numbers in the portal's language. Instants are displayed in the organization's
 * time zone (from `me`; the default zone only while it loads); `today`/`dayOf` use the API's
 * due-date calendar (São Paulo) instead. `formatDay` takes a date-only
 * `YYYY-MM-DD` and never shifts it; `formatDateTime` takes an instant.
 */
export function usePortalFormat() {
  const locale = useLocale();
  const { data: me } = usePortalMe();
  const timeZone = me?.timezone ?? DEFAULT_TIME_ZONE;

  return useMemo(() => {
    const dateTime = new Intl.DateTimeFormat(locale, {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const number = new Intl.NumberFormat(locale);
    return {
      locale,
      timeZone,
      formatDay: (date: string) => formatDay(date, locale),
      formatDateTime: (iso: string) => dateTime.format(new Date(iso)),
      formatNumber: (n: number) => number.format(n),
      formatFileSize: (bytes: number) => formatFileSize(bytes, locale),
      /** Today on the API's due-date calendar (São Paulo), `YYYY-MM-DD`; for overdue/due-day counts. */
      today: () => dueToday(),
      /** The day of an instant on the API's due-date calendar (São Paulo), `YYYY-MM-DD`. */
      dayOf: (iso: string) => dueDayOf(iso),
      /** An instant shown as the organization's calendar day ("10/12/2026" / "12/10/2026"). */
      formatInstantDay: (iso: string) => formatDay(dayIn(iso, timeZone), locale),
    };
  }, [locale, timeZone]);
}

/**
 * Arguments for the messages that name the firm (`hasFirm` picks the sentence that
 * says "o escritório" / "your firm" while the organization's name is unknown).
 */
export function usePortalFirm(): { firm: string; hasFirm: "yes" | "no" } {
  const { data: me } = usePortalMe();
  return me?.organizationName
    ? { firm: me.organizationName, hasFirm: "yes" }
    : { firm: "", hasFirm: "no" };
}

/** "Vence hoje" / "Due in 3 days" for a day count (`daysBetween(today, due)`). */
export function usePortalDueLabel() {
  const t = useTranslations();
  return useCallback((days: number) => t("portal.tasks.due", dueArgs(days)), [t]);
}

/** The label of a mime type ("PDF", "Planilha Excel" / "Excel spreadsheet"). */
export function useFileTypeLabel() {
  const t = useTranslations();
  return useCallback((mimeType: string) => t(fileTypeKey(mimeType)), [t]);
}

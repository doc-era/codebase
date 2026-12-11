"use client";

import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";

/**
 * A date formatted in the UI language, for places that cannot call hooks
 * themselves (e.g. table column definitions). `pattern` is a date-fns pattern;
 * prefer the localized tokens ("P", "PP", "p").
 */
export function LocalizedDate({ value, pattern = "P" }: { value: string | number | Date; pattern?: string }) {
  const locale = useDateFnsLocale();
  return <>{format(new Date(value), pattern, { locale })}</>;
}

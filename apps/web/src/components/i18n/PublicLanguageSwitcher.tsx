"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@doc-era/i18n";
import { Languages } from "lucide-react";
import { setLocaleCookie } from "@/i18n/locale-cookie";
import { cn } from "@/lib/utils";
import { languageLabels, supportedLocales, isSupportedLocale } from "./LanguageSelect";

/** Language picker for logged-out pages: stores NEXT_LOCALE and re-renders. */
export function PublicLanguageSwitcher({
  className,
  onChange,
}: {
  className?: string;
  /** Called after the cookie is set, with the newly chosen locale. */
  onChange?: (locale: Locale) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <label className={cn("inline-flex items-center gap-1.5 text-xs text-de-ink-muted", className)}>
      <Languages className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span className="sr-only">{t("common.languageSwitcher.label")}</span>
      <select
        value={locale}
        disabled={isPending}
        onChange={(e) => {
          const next = e.target.value;
          if (!isSupportedLocale(next) || next === locale) return;
          setLocaleCookie(next);
          onChange?.(next);
          startTransition(() => router.refresh());
        }}
        className="de-select h-7 rounded-de-sm border border-transparent bg-transparent pl-1.5 text-xs text-de-ink-muted hover:border-de-border focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-de-focus-ring disabled:opacity-60"
      >
        {supportedLocales.map((l) => (
          <option key={l} value={l} lang={l}>
            {t(languageLabels[l])}
          </option>
        ))}
      </select>
    </label>
  );
}

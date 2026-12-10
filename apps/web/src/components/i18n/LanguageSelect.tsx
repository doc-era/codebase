"use client";

import type { ComponentPropsWithoutRef } from "react";
import { useTranslations } from "next-intl";
import type { Locale, MessageKey } from "@doc-era/i18n";
import { deInputClass } from "@/components/settings/SettingsSection";
import { cn } from "@/lib/utils";

/**
 * Every supported locale with its label key. Typed as Record<Locale, …> so a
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

const DEFAULT_VALUE = "";

type BaseProps = Omit<ComponentPropsWithoutRef<"select">, "value" | "onChange" | "defaultValue">;

type LanguageSelectProps = BaseProps &
  (
    | { value: Locale; onChange: (locale: Locale) => void; defaultOptionLabel?: undefined }
    | {
        value: Locale | null;
        onChange: (locale: Locale | null) => void;
        /** Adds a first option that maps to `null` (e.g. "Padrão da organização"). */
        defaultOptionLabel: string;
      }
  );

/** Native select of the supported languages, each named in its own language. */
export function LanguageSelect({ value, onChange, defaultOptionLabel, className, ...props }: LanguageSelectProps) {
  const t = useTranslations();

  return (
    <select
      {...props}
      value={value ?? DEFAULT_VALUE}
      onChange={(e) => {
        const next = e.target.value;
        if (isSupportedLocale(next)) (onChange as (l: Locale | null) => void)(next);
        else if (defaultOptionLabel !== undefined) (onChange as (l: Locale | null) => void)(null);
      }}
      className={cn(deInputClass, "de-select", className)}
    >
      {defaultOptionLabel !== undefined && <option value={DEFAULT_VALUE}>{defaultOptionLabel}</option>}
      {supportedLocales.map((locale) => (
        <option key={locale} value={locale} lang={locale}>
          {t(languageLabels[locale])}
        </option>
      ))}
    </select>
  );
}

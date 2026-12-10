"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { setLocaleCookie } from "@/i18n/locale-cookie";
import { isSupportedLocale, languageLabels, supportedLocales } from "@/i18n/languages";
import { cn } from "@/lib/utils";

/**
 * The customer's language: saved on the account, then the cookie and a refresh
 * so the page re-renders in it. Each language is named in its own language.
 */
export function LanguageMenu({ className }: { className?: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function change(next: string) {
    if (!isSupportedLocale(next) || next === locale) return;
    setSaving(true);
    try {
      await api.patch("/auth/me/language", { language: next });
      setLocaleCookie(next);
      router.refresh();
    } catch {
      toast.error(t("portal.languageMenu.saveError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <select
      aria-label={t("common.languageSwitcher.label")}
      value={locale}
      disabled={saving}
      onChange={(e) => void change(e.target.value)}
      className={cn(
        "h-[34px] rounded-de-md border border-de-border bg-de-surface px-2 text-[13px] text-de-ink disabled:opacity-60",
        className,
      )}
    >
      {supportedLocales.map((l) => (
        <option key={l} value={l} lang={l}>
          {t(languageLabels[l])}
        </option>
      ))}
    </select>
  );
}

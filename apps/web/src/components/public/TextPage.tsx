import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PublicLanguageSwitcher } from "@/components/i18n/PublicLanguageSwitcher";
import { DocEraLogo } from "@/components/auth/DocEraLogo";

/** Long-form public pages (terms, privacy, blog): logo bar, title, readable column. */
export async function TextPage({
  title,
  meta,
  children,
}: {
  title: ReactNode;
  /** Line under the title, e.g. "Última atualização: …". */
  meta?: ReactNode;
  children: ReactNode;
}) {
  const t = await getTranslations();
  return (
    <div className="min-h-dvh bg-de-canvas font-de-sans text-de-ink">
      <header className="border-b border-de-border bg-de-surface">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <DocEraLogo />
          <div className="flex items-center gap-3">
            <PublicLanguageSwitcher />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-de-xs text-[13px] font-medium text-de-ink-muted hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
            >
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
              {t("public.textPage.back")}
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[760px] px-5 py-12 sm:px-8 sm:py-16">
        <h1 className="m-0 font-de-display text-[36px] leading-[44px] font-semibold tracking-[-0.015em] text-balance">
          {title}
        </h1>
        {meta && <p className="mt-3 mb-0 text-sm text-de-ink-subtle">{meta}</p>}
        <article className="de-prose mt-10">{children}</article>
      </main>
      <footer className="border-t border-de-border bg-de-surface">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-5 py-8 text-[13px] text-de-ink-muted sm:px-8">
          <span>{t("public.copyright", { year: new Date().getFullYear() })}</span>
          <nav className="flex gap-5">
            <Link href="/terms" className="hover:text-de-ink hover:underline">
              {t("public.textPage.terms")}
            </Link>
            <Link href="/privacy" className="hover:text-de-ink hover:underline">
              {t("public.textPage.privacy")}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

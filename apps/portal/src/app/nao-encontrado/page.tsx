import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Globe } from "lucide-react";
import { PortalFooter } from "@/components/portal-footer";

export async function generateMetadata() {
  const t = await getTranslations();
  return { title: t("portal.notFound.title") };
}

export default async function NotFoundPage() {
  const t = await getTranslations();
  const host = (await headers()).get("host");

  return (
    <main className="flex min-h-screen flex-col items-center gap-8 bg-de-canvas px-5 pt-16 pb-8 font-de-sans text-de-ink">
      <div className="flex max-w-[440px] flex-1 flex-col items-center justify-center gap-4 text-center">
        <span
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink"
        >
          <Globe className="size-5" />
        </span>
        <h1 className="m-0 font-de-display text-[28px] leading-9 font-semibold tracking-[-0.01em] sm:text-[32px] sm:leading-10">
          {t("portal.notFound.title")}
        </h1>
        <p className="m-0 text-base leading-6 text-de-ink-muted">
          {t("portal.notFound.description")}
        </p>
        {host && (
          <div className="flex flex-col gap-0.5 rounded-de-md border border-de-border bg-de-surface-sunken px-4 py-3">
            <span className="text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
              {t("portal.notFound.address")}
            </span>
            <span className="font-de-mono text-[13px] break-all">{host}</span>
          </div>
        )}
      </div>
      <PortalFooter />
    </main>
  );
}

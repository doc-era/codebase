"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { api, isNotFound } from "@/lib/api";
import type { PortalContext } from "@/hooks/use-portal-me";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocaleSync } from "@/components/locale-sync";
import { OrgMark } from "@/components/org-mark";
import { PortalFooter } from "@/components/portal-footer";

/**
 * Layout of the auth screens: the firm's identity on top, a card with the
 * form, an optional note under it and the Doc Era footer. Sends the visitor to
 * the not-found page when the portal does not exist or is turned off.
 */
export function AuthShell({
  title,
  description,
  note,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [organizationName, setOrganizationName] = useState<string | null>(null);
  const [defaultLanguage, setDefaultLanguage] = useState<string | null>(null);
  // First visit (no NEXT_LOCALE cookie): start in the organization's language.
  useLocaleSync(defaultLanguage, true);

  useEffect(() => {
    let active = true;
    api
      .get<PortalContext>("/context")
      .then((res) => {
        if (!active) return;
        setOrganizationName(res.data.organizationName);
        setDefaultLanguage(res.data.defaultLanguage ?? null);
      })
      .catch((error) => {
        if (active && isNotFound(error)) router.replace("/nao-encontrado");
      });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen flex-col items-center gap-8 bg-de-canvas px-5 pt-12 pb-8 font-de-sans text-de-ink sm:px-6 sm:pt-16">
      <div className="flex items-center gap-3 self-start sm:self-center">
        {organizationName ? (
          <>
            <OrgMark name={organizationName} className="size-10 text-sm sm:size-11 sm:text-base" />
            <div className="flex min-w-0 flex-col">
              <span className="font-de-display text-[15px] leading-[22px] font-semibold sm:text-lg sm:leading-[26px]">
                {organizationName}
              </span>
              <span className="text-xs text-de-ink-muted">{t("portal.shell.clientPortal")}</span>
            </div>
          </>
        ) : (
          <>
            <Skeleton className="size-11 rounded-de-md" />
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-3 w-24" />
            </div>
          </>
        )}
      </div>

      <section className="flex w-full max-w-[440px] flex-col gap-6 sm:rounded-de-lg sm:border sm:border-de-border sm:bg-de-surface sm:p-8">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 font-de-display text-[28px] leading-9 font-semibold tracking-[-0.01em] text-de-ink sm:text-[32px] sm:leading-10">
            {title}
          </h1>
          {description && <p className="m-0 text-[15px] leading-[22px] text-de-ink-muted sm:text-base sm:leading-6">{description}</p>}
        </div>
        {children}
      </section>

      {note && <div className="w-full max-w-[440px] text-[13px] leading-[18px] text-de-ink-muted">{note}</div>}

      <PortalFooter className="mt-auto" />
    </main>
  );
}

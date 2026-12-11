"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MessageKey } from "@doc-era/i18n";
import { useTranslations } from "next-intl";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LanguageMenu } from "@/components/language-menu";
import { OrgMark } from "@/components/org-mark";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PortalMe } from "@/hooks/use-portal-me";
import { usePendingRequestCount } from "@/hooks/use-portal-requests";
import { usePendingSignatureCount } from "@/hooks/use-portal-signatures";
import { useUrgentTaskCount } from "@/hooks/use-portal-tasks";

const NAV: { href: string; label: MessageKey }[] = [
  { href: "/inicio", label: "portal.nav.home" },
  { href: "/documentos", label: "portal.nav.documents" },
  { href: "/tarefas", label: "portal.nav.tasks" },
  { href: "/solicitacoes", label: "portal.nav.requests" },
  { href: "/assinaturas", label: "portal.nav.signatures" },
];

export function PortalHeader({ me, onLogout }: { me?: PortalMe; onLogout: () => void }) {
  const t = useTranslations();
  const pathname = usePathname();
  const { data: pendingCount = 0 } = usePendingRequestCount();
  const { data: signCount = 0 } = usePendingSignatureCount();
  const { data: taskCount = 0 } = useUrgentTaskCount();
  const person = me?.representativeName || me?.customerName;
  const company = me?.representativeName ? me.customerName : null;

  return (
    <header className="border-b border-de-border bg-de-surface font-de-sans text-de-ink">
      <div className="mx-auto flex min-h-[60px] max-w-[1120px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:min-h-[72px] sm:px-6">
        <Link href="/inicio" className="flex min-w-0 items-center gap-3 rounded-de-md text-de-ink">
          {me ? (
            <>
              <OrgMark name={me.organizationName} className="size-8 text-xs sm:size-9 sm:text-[13px]" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-de-display text-[15px] leading-[22px] font-semibold">
                  {me.organizationName}
                </span>
                <span className="hidden text-xs text-de-ink-muted sm:block">{t("portal.shell.clientPortal")}</span>
              </span>
            </>
          ) : (
            <>
              <Skeleton className="size-9 rounded-de-md" />
              <Skeleton className="h-4 w-40" />
            </>
          )}
        </Link>

        <nav aria-label={t("portal.nav.label")} className="order-last -mx-1 flex w-full gap-0.5 overflow-x-auto px-1 sm:order-none sm:mx-0 sm:w-auto sm:flex-1 sm:overflow-visible sm:px-0">
          {NAV.map((item) => {
            const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex h-[34px] shrink-0 items-center rounded-de-md px-2.5 whitespace-nowrap text-[13px] leading-[18px] font-medium",
                  current
                    ? "bg-de-brand-soft text-de-ink"
                    : "text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink",
                )}
              >
                {t(item.label)}
                {item.href === "/assinaturas" && signCount > 0 && (
                  <span
                    aria-label={t("portal.nav.signaturesBadge", { count: signCount })}
                    className="ml-1.5 grid min-w-[18px] place-items-center rounded-full bg-de-brand px-1 text-[11px] leading-[18px] font-semibold text-de-on-brand"
                  >
                    {signCount}
                  </span>
                )}
                {item.href === "/tarefas" && taskCount > 0 && (
                  <span
                    aria-label={t("portal.nav.tasksBadge", { count: taskCount })}
                    className="ml-1.5 grid min-w-[18px] place-items-center rounded-full bg-de-brand px-1 text-[11px] leading-[18px] font-semibold text-de-on-brand"
                  >
                    {taskCount}
                  </span>
                )}
                {item.href === "/solicitacoes" && pendingCount > 0 && (
                  <span
                    aria-label={t("portal.nav.requestsBadge", { count: pendingCount })}
                    className="ml-1.5 grid min-w-[18px] place-items-center rounded-full bg-de-brand px-1 text-[11px] leading-[18px] font-semibold text-de-on-brand"
                  >
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3 sm:ml-0">
          {person ? (
            <>
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-de-brand-soft text-[13px] font-semibold text-de-brand-ink"
              >
                {initials(person)}
              </span>
              <span className="hidden min-w-0 flex-col md:flex">
                <span className="max-w-48 truncate text-[13px] leading-[18px] font-medium">{person}</span>
                {company && <span className="max-w-48 truncate text-xs text-de-ink-muted">{company}</span>}
              </span>
            </>
          ) : (
            <Skeleton className="size-9 rounded-full" />
          )}
          <LanguageMenu />
          <Button variant="ghost" size="sm" onClick={onLogout}>
            <LogOut />
            {t("portal.nav.logout")}
          </Button>
        </div>
      </div>
    </header>
  );
}

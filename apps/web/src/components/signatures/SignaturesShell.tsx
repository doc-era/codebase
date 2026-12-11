"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { FileSignature } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, Panel, PanelEmpty, SkeletonLine } from "@/components/de";
import { ProductGuard } from "@/components/guards/ProductGuard";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

const TABS: { href: string; label: MessageKey }[] = [
  { href: "", label: "signing.sender.shell.tabs.requests" },
  { href: "/batches", label: "signing.sender.shell.tabs.batches" },
];

/** Title, tabs and the module/permission checks shared by the Assinaturas pages. */
export function SignaturesShell({ orgId, children }: { orgId: string; children: ReactNode }) {
  const t = useTranslations();
  const pathname = usePathname();
  const base = `/dashboard/${orgId}/signatures`;

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold">{t("signing.sender.shell.title")}</h1>
        <p className="m-0 max-w-[68ch] text-de-ink-muted">
          {t("signing.sender.shell.description")}
        </p>
      </div>

      <ProductGuard
        orgId={orgId}
        product="document-signer"
        errorVariant="panel"
        loading={
          <div className="flex flex-col gap-3" aria-busy="true" aria-label={t("signing.sender.shell.loading")}>
            <SkeletonLine className="h-9 w-48" />
            <SkeletonLine className="h-48 w-full" />
          </div>
        }
        inactive={
          <Panel>
            <PanelEmpty icon={<FileSignature strokeWidth={1.75} />} title={t("signing.sender.shell.notInPlanTitle")}>
              {t("signing.sender.shell.notInPlanHint")}
            </PanelEmpty>
          </Panel>
        }
      >
        <OrganizationPermissionGuard permission="document_signer.view">
          <nav aria-label={t("signing.sender.shell.tabsAria")} className="flex gap-6 border-b border-de-border">
            {TABS.map((tab) => {
              const href = base + tab.href;
              const active = tab.href ? pathname.startsWith(href) : pathname === href;
              return (
                <Link
                  key={tab.label}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative pt-1 pb-3 text-sm font-medium text-de-ink-muted hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring",
                    active &&
                      "text-de-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-t-sm after:bg-de-brand"
                  )}
                >
                  {t(tab.label)}
                </Link>
              );
            })}
          </nav>
          <div className="min-w-0">{children}</div>
        </OrganizationPermissionGuard>
      </ProductGuard>
    </div>
  );
}

export const chipClass = (active: boolean) =>
  cn(
    "inline-flex h-7 items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring",
    active
      ? "border-de-brand bg-de-brand-soft text-de-brand-ink"
      : "border-de-border text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink"
  );

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  const t = useTranslations();
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-de-border px-4 py-3">
      <span className="text-xs text-de-ink-muted tabular-nums">
        {t("signing.sender.shell.pageOf", { page, total: totalPages })}
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => onPage(page - 1)} disabled={page === 1}>
          {t("signing.sender.shell.previous")}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => onPage(page + 1)} disabled={page >= totalPages}>
          {t("signing.sender.shell.next")}
        </Button>
      </div>
    </div>
  );
}

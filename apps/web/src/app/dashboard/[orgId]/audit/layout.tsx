"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { use } from "react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { cn } from "@/lib/utils";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

type Props = {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
};

const TABS: { id: string; labelKey: MessageKey; permission: string }[] = [
  { id: "info", labelKey: "audit.page.tabs.activity", permission: "audit.view" },
  { id: "security", labelKey: "audit.page.tabs.security", permission: "audit.security_alerts.view" },
];

export default function AuditLayout({ children, params }: Props) {
  const { orgId } = use(params);
  const t = useTranslations();
  const pathname = usePathname();

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold">{t("audit.page.title")}</h1>
        <p className="m-0 max-w-[68ch] text-de-ink-muted">
          {t("audit.page.description")}
        </p>
      </div>

      <nav aria-label={t("audit.page.sectionsAria")} className="flex gap-6 border-b border-de-border">
        {TABS.map((tab) => {
          const href = `/dashboard/${orgId}/audit/${tab.id}`;
          const active = pathname === href;
          return (
            <OrganizationPermissionGuard key={tab.id} permission={tab.permission}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative pt-1 pb-3 text-sm font-medium text-de-ink-muted hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring",
                  active &&
                    "text-de-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-t-sm after:bg-de-brand"
                )}
              >
                {t(tab.labelKey)}
              </Link>
            </OrganizationPermissionGuard>
          );
        })}
      </nav>

      <div className="min-w-0">{children}</div>
    </div>
  );
}

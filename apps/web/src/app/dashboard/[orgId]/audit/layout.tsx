"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { use } from "react";
import { cn } from "@/lib/utils";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

type Props = {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
};

const TABS = [
  { id: "info", label: "Atividades", permission: "audit.view" },
  { id: "security", label: "Segurança", permission: "audit.security_alerts.view" },
] as const;

export default function AuditLayout({ children, params }: Props) {
  const { orgId } = use(params);
  const pathname = usePathname();

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold">Auditoria</h1>
        <p className="m-0 max-w-[68ch] text-de-ink-muted">
          O registro do que foi feito na organização, por quem, quando e de onde.
        </p>
      </div>

      <nav aria-label="Seções da auditoria" className="flex gap-6 border-b border-de-border">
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
                {tab.label}
              </Link>
            </OrganizationPermissionGuard>
          );
        })}
      </nav>

      <div className="min-w-0">{children}</div>
    </div>
  );
}

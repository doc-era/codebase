"use client";

import { use } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { Building2, CreditCard, KeyRound, Layers, PenLine, ShieldCheck, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useOrganization } from "@/contexts/OrganizationContext";
import { usePermissionSetName } from "@/lib/permission-sets";
import { OrganizationProductSlugs, useOrganizationProducts } from "../../../../hooks/use-product";

type Section = {
  id: string;
  label: MessageKey;
  icon: LucideIcon;
  permission: string | null;
  productSlug?: OrganizationProductSlugs;
  /** Shown when the user can see at least one of these. */
  anyOf?: { permission: string; productSlug?: OrganizationProductSlugs }[];
};

const GROUPS: { label: MessageKey; sections: Section[] }[] = [
  {
    label: "org.settingsNav.groups.organization",
    sections: [
      { id: "general", label: "org.settingsNav.sections.general", icon: Building2, permission: null },
      { id: "members", label: "org.settingsNav.sections.members", icon: Users, permission: "members.view" },
      { id: "permissions", label: "org.settingsNav.sections.permissions", icon: ShieldCheck, permission: "permissions.manage" },
      {
        id: "catalogs",
        label: "org.settingsNav.sections.catalogs",
        icon: Layers,
        permission: null,
        anyOf: [
          { permission: "document-types.read" },
          { permission: "workflows.read", productSlug: "document-workflows" as OrganizationProductSlugs },
          { permission: "customers.manage_fields", productSlug: "customer-management" },
        ],
      },
    ],
  },
  {
    label: "org.settingsNav.groups.account",
    sections: [
      { id: "signatures", label: "org.settingsNav.sections.signatures", icon: PenLine, permission: null },
      { id: "certificates", label: "org.settingsNav.sections.certificates", icon: KeyRound, permission: null },
    ],
  },
  {
    label: "org.settingsNav.groups.billing",
    sections: [{ id: "subscription", label: "org.settingsNav.sections.subscription", icon: CreditCard, permission: "billing.view" }],
  },
];

type Props = {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
};

export default function SettingsLayout({ children, params }: Props) {
  const { orgId } = use(params);
  const pathname = usePathname();
  const t = useTranslations();
  const permissionSetName = usePermissionSetName();
  const { productStatus } = useOrganizationProducts(orgId);
  // If the plan failed to load, keep the section reachable: its page shows the error and a retry.
  const hasProduct = (slug: OrganizationProductSlugs) => {
    const status = productStatus(slug);
    return status === "active" || status === "error";
  };
  const { currentOrganization, hasPermission } = useOrganization();
  const roleSet = currentOrganization?.permissionSets?.[0];
  const role = roleSet ? permissionSetName(roleSet) : undefined;

  const visible = (s: Section) =>
    s.anyOf
      ? s.anyOf.some((c) => hasPermission(c.permission) && (!c.productSlug || hasProduct(c.productSlug)))
      : !s.productSlug || hasProduct(s.productSlug);
  const isActive = (id: string) => {
    const base = `/dashboard/${orgId}/settings`;
    return pathname === `${base}/${id}` || pathname.startsWith(`${base}/${id}/`) || (id === "general" && pathname === base);
  };

  const guard = (s: Section, node: React.ReactNode) =>
    s.permission ? (
      <OrganizationPermissionGuard key={s.id} permission={s.permission}>
        {node}
      </OrganizationPermissionGuard>
    ) : (
      node
    );

  return (
    <div className="flex flex-col gap-6 font-de-sans text-sm text-de-ink">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold">{t("org.settingsNav.title")}</h1>
        {currentOrganization && (
          <p className="m-0 text-de-ink-muted">
            {role
              ? t("org.settingsNav.organizationAndRole", { name: currentOrganization.name, role })
              : currentOrganization.name}
          </p>
        )}
      </div>

      {/* Below lg: horizontal chips */}
      <nav aria-label={t("org.settingsNav.sectionsAria")} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden">
        {GROUPS.flatMap((g) => g.sections)
          .filter(visible)
          .map((s) =>
            guard(
              s,
              <Link
                key={s.id}
                href={`/dashboard/${orgId}/settings/${s.id}`}
                aria-current={isActive(s.id) ? "page" : undefined}
                className="shrink-0 rounded-full border border-de-border bg-de-surface px-3 py-1.5 text-[13px] leading-[18px] font-medium whitespace-nowrap text-de-ink-muted hover:text-de-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring aria-[current=page]:border-de-ink aria-[current=page]:bg-de-ink aria-[current=page]:text-de-surface"
              >
                {t(s.label)}
              </Link>
            )
          )}
      </nav>

      <div className="flex items-start gap-8">
        <nav aria-label={t("org.settingsNav.sectionsAria")} className="-mt-3.5 hidden w-[232px] shrink-0 lg:block">
          {GROUPS.map((group) => {
            const sections = group.sections.filter(visible);
            if (sections.length === 0) return null;
            return (
              <div key={group.label} className="flex flex-col gap-0.5">
                <div className="px-2.5 pt-3.5 pb-1.5 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-subtle uppercase">
                  {t(group.label)}
                </div>
                {sections.map((s) => {
                  const active = isActive(s.id);
                  return guard(
                    s,
                    <Link
                      key={s.id}
                      href={`/dashboard/${orgId}/settings/${s.id}`}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-[34px] items-center gap-2.5 rounded-de-md px-2.5 text-[13px] leading-[18px] font-medium text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring",
                        active && "bg-de-surface text-de-ink shadow-[0_0_0_1px_var(--de-border),var(--de-shadow-sm)] hover:bg-de-surface"
                      )}
                    >
                      <s.icon className={cn("size-4 shrink-0", active && "text-de-brand-ink")} strokeWidth={1.75} aria-hidden="true" />
                      {t(s.label)}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="min-w-0 max-w-[900px] flex-1">{children}</div>
      </div>
    </div>
  );
}

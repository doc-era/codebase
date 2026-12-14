"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import type { LucideIcon } from "lucide-react";
import {
  Briefcase,
  Building2,
  CheckCircle2,
  FileSignature,
  FileText,
  Home,
  Settings,
  Shield,
  Trash2,
  UserCircle,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { OrganizationSwitcher } from "./OrganizationSwitcher";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import {
  OrganizationProductSlugs,
  useOrganizationProducts,
} from "../../hooks/use-product";

type NavItem = {
  title: MessageKey;
  icon: LucideIcon;
  href: (orgId: string) => string;
  permission: string | null;
  productSlug?: OrganizationProductSlugs;
};

const NAV_GROUPS: { label: MessageKey; items: NavItem[] }[] = [
  {
    label: "org.shell.nav.groupWorkspace",
    items: [
      {
        title: "org.shell.nav.home",
        icon: Home,
        href: (orgId) => `/dashboard/${orgId}`,
        permission: null,
      },
      {
        title: "org.shell.nav.documents",
        icon: FileText,
        href: (orgId) => `/dashboard/${orgId}/documents`,
        permission: "documents.view",
      },
      {
        title: "org.shell.nav.approvals",
        icon: CheckCircle2,
        href: (orgId) => `/dashboard/${orgId}/approvals`,
        permission: "workflows.read",
        productSlug: "document-workflows" as OrganizationProductSlugs,
      },
      {
        title: "org.shell.nav.signatures",
        icon: FileSignature,
        href: (orgId) => `/dashboard/${orgId}/signatures`,
        permission: "document_signer.view",
        productSlug: "document-signer" as OrganizationProductSlugs,
      },
      {
        title: "org.shell.nav.customers",
        icon: UserCircle,
        href: (orgId) => `/dashboard/${orgId}/customers`,
        permission: "customers.read",
        productSlug: "customer-management",
      },
      {
        title: "org.shell.nav.services",
        icon: Briefcase,
        href: (orgId) => `/dashboard/${orgId}/customers/service-flows`,
        permission: "service-flows.read",
        productSlug: "customer-management",
      },
    ],
  },
  {
    label: "org.shell.nav.groupOrganization",
    items: [
      {
        title: "org.shell.nav.departments",
        icon: Building2,
        href: (orgId) => `/dashboard/${orgId}/departments`,
        permission: "departments.manage",
      },
      {
        title: "org.shell.nav.audit",
        icon: Shield,
        href: (orgId) => `/dashboard/${orgId}/audit`,
        permission: "audit.view",
      },
      {
        title: "org.shell.nav.trash",
        icon: Trash2,
        href: (orgId) => `/dashboard/${orgId}/trash`,
        permission: "documents.view",
      },
      {
        title: "org.shell.nav.settings",
        icon: Settings,
        href: (orgId) => `/dashboard/${orgId}/settings`,
        permission: "settings.view",
      },
    ],
  },
];

type Props = {
  orgId: string;
};

export const AppSidebar = ({ orgId }: Props) => {
  const t = useTranslations();
  const pathname = usePathname();
  const { productStatus } = useOrganizationProducts(orgId);
  // If the plan failed to load, keep module links: their pages show the error and a retry.
  const showModule = (slug: OrganizationProductSlugs) => {
    const status = productStatus(slug);
    return status === "active" || status === "error";
  };

  const isActive = (href: string) => {
    if (href === `/dashboard/${orgId}`) {
      return pathname === href;
    }
    // "Serviços" lives under "Clientes": only the most specific item is active
    const matches = NAV_GROUPS.flatMap((g) => g.items)
      .map((item) => item.href(orgId))
      .filter((h) => h !== `/dashboard/${orgId}` && pathname.startsWith(h));
    return matches.includes(href) && matches.every((h) => h.length <= href.length);
  };

  return (
    <Sidebar collapsible="icon" className="font-de-sans">
      <SidebarHeader className="gap-4 px-3 pt-4 pb-2">
        <Link
          href={`/dashboard/${orgId}`}
          aria-label={t("org.shell.sidebar.homeAria")}
          className="flex items-center gap-2.5 rounded-de-sm px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          <Image src="/logo/docera/mark-navy.png" alt="" width={27} height={28} className="h-7 w-auto dark:hidden" />
          <Image src="/logo/docera/mark-white.png" alt="" width={27} height={28} className="hidden h-7 w-auto dark:block" />
          <Image src="/logo/docera/wordmark-navy.png" alt="" width={75} height={14} className="h-3.5 w-auto dark:hidden group-data-[collapsible=icon]:hidden" />
          <Image src="/logo/docera/wordmark-white.png" alt="" width={75} height={14} className="hidden h-3.5 w-auto dark:block dark:group-data-[collapsible=icon]:hidden" />
        </Link>
        <OrganizationSwitcher />
      </SidebarHeader>

      <SidebarContent className="gap-1 px-1">
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="h-7 px-2 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-subtle uppercase">
              {t(group.label)}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items
                  .filter((item) => !item.productSlug || showModule(item.productSlug))
                  .map((item) => {
                    const href = item.href(orgId);
                    const active = isActive(href);
                    const navItem = (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          tooltip={t(item.title)}
                          className="h-[34px] gap-2.5 rounded-de-md px-2 text-[13px] leading-[18px] font-medium text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink data-[active=true]:bg-de-brand-soft data-[active=true]:text-de-ink data-[active=true]:[&>svg]:text-de-brand-ink [&>svg]:size-4"
                        >
                          <Link href={href} aria-current={active ? "page" : undefined}>
                            <item.icon strokeWidth={1.75} />
                            <span>{t(item.title)}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );

                    return item.permission ? (
                      <OrganizationPermissionGuard key={item.title} permission={item.permission}>
                        {navItem}
                      </OrganizationPermissionGuard>
                    ) : (
                      navItem
                    );
                  })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
};

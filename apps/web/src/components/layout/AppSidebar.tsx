"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Settings,
  FileText,
  Users,
  Trash2,
  CheckCircle2,
  Shield,
  FileSignature,
  UserCircle,
  Briefcase,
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { OrganizationSwitcher } from "./OrganizationSwitcher";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import {
  OrganizationProductSlugs,
  useOrganizationProduct,
} from "../../hooks/use-product";

const navItems = [
  {
    title: "Início",
    icon: Home,
    href: (orgId: string) => `/dashboard/${orgId}`,
    permission: null,
  },
  {
    title: "Documentos",
    icon: FileText,
    href: (orgId: string) => `/dashboard/${orgId}/documents`,
    permission: "documents.view",
  },
  {
    title: "Assinaturas em Lote",
    icon: FileSignature,
    href: (orgId: string) => `/dashboard/${orgId}/signatures/batches`,
    permission: "document_signer.view",
    productSlug: "document-signer",
  },
  {
    title: "Aprovações",
    icon: CheckCircle2,
    href: (orgId: string) => `/dashboard/${orgId}/approvals`,
    permission: "workflows.read",
    productSlug: "document-workflows",
  },
  {
    title: "Departamentos",
    icon: Users,
    href: (orgId: string) => `/dashboard/${orgId}/departments`,
    permission: "departments.manage",
  },
  {
    title: "Clientes",
    icon: UserCircle,
    href: (orgId: string) => `/dashboard/${orgId}/customers`,
    permission: "customers.read",
    productSlug: "customer-management",
  },
  {
    title: "Serviços",
    icon: Briefcase,
    href: (orgId: string) => `/dashboard/${orgId}/customers/service-flows`,
    permission: "service-flows.read",
    productSlug: "customer-management",
  },
  {
    title: "Lixeira",
    icon: Trash2,
    href: (orgId: string) => `/dashboard/${orgId}/trash`,
    permission: "documents.view",
  },
  {
    title: "Auditoria",
    icon: Shield,
    href: (orgId: string) => `/dashboard/${orgId}/audit`,
    permission: "audit.view",
  },
  {
    title: "Configurações",
    icon: Settings,
    href: (orgId: string) => `/dashboard/${orgId}/settings`,
    permission: "settings.view",
  },
];

type Props = {
  orgId: string;
};
export const AppSidebar = ({ orgId }: Props) => {
  const pathname = usePathname();

  const hasProduct = useOrganizationProduct(orgId);

  const isActive = (href: string) => {
    if (href === `/dashboard/${orgId}`) {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <OrganizationSwitcher />
      </SidebarHeader>

      <ScrollArea className="h-[calc(100dvh-4rem)] group-data-[collapsible=icon]:h-[calc(100dvh-3.5rem)]">
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel className="group-data-[collapsible=icon]:opacity-100 group-data-[state=collapsed]:mb-2">
              <hr className="hidden w-full group-data-[state=collapsed]:block" />
              <span className="group-data-[state=collapsed]:hidden text-sm font-medium">
                Navegação
              </span>
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="group-data-[state=collapsed]:gap-1">
                {navItems
                  .filter(
                    (item) =>
                      !item.productSlug ||
                      hasProduct(item.productSlug as OrganizationProductSlugs)
                  )
                  .map((item) => {
                    const href = item.href(orgId);
                    const NavItem = (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          asChild
                          isActive={isActive(href)}
                          tooltip={item.title}
                          className="
                          h-11 gap-3
                          group-data-[state=collapsed]:h-auto 
                          group-data-[state=collapsed]:w-14 
                          group-data-[state=collapsed]:flex-col 
                          group-data-[state=collapsed]:gap-1.5 
                          group-data-[state=collapsed]:px-0 
                          group-data-[state=collapsed]:py-3
                          [&>svg]:size-5
                          [&>svg]:group-data-[state=collapsed]:size-6
                          [&>span]:text-sm
                          [&>span]:font-medium
                          [&>span]:group-data-[state=collapsed]:text-xs
                        "
                        >
                          <Link href={href}>
                            <item.icon />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );

                    let renderedItem = NavItem;

                    // Wrap with permission guard if needed
                    if (item.permission) {
                      renderedItem = (
                        <OrganizationPermissionGuard
                          key={item.title}
                          permission={item.permission}
                        >
                          {renderedItem}
                        </OrganizationPermissionGuard>
                      );
                    }

                    return renderedItem;
                  })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </ScrollArea>
      <SidebarRail />
    </Sidebar>
  );
};

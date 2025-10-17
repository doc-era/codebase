"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Home, Settings, FileText } from "lucide-react";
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
} from "@/components/ui/sidebar";
import { OrganizationSwitcher } from "./OrganizationSwitcher";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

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
    permission: null,
  },
  {
    title: "Configurações",
    icon: Settings,
    href: (orgId: string) => `/dashboard/${orgId}/settings`,
    permission: "settings.view",
  },
];

export function AppSidebar() {
  const params = useParams();
  const pathname = usePathname();
  const orgId = params.orgId as string;

  const isActive = (href: string) => {
    if (href === `/dashboard/${orgId}`) {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <Sidebar>
      <SidebarHeader className="border-b px-3 py-4">
        <OrganizationSwitcher />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navegação</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="flex flex-col gap-4">
              {navItems.map((item) => {
                const href = item.href(orgId);
                const NavItem = (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(href)}
                      className=" hover:bg-primary hover:text-primary-foreground h-auto"
                    >
                      <Link href={href}>
                        <item.icon className="!size-5" />
                        <span className="text-xl font-medium">
                          {item.title}
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );

                if (item.permission) {
                  return (
                    <OrganizationPermissionGuard
                      key={item.title}
                      permission={item.permission}
                    >
                      {NavItem}
                    </OrganizationPermissionGuard>
                  );
                }

                return NavItem;
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

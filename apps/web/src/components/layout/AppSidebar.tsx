"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Home, Settings } from "lucide-react";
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
      <SidebarHeader className="border-b px-6 py-4">
        <OrganizationSwitcher />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navegação</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const href = item.href(orgId);
                const NavItem = (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive(href)}>
                      <Link href={href}>
                        <item.icon />
                        <span>{item.title}</span>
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

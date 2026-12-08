"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  ShieldCheck,
  Settings,
  Key,
  X,
  Package,
  CreditCard,
  DollarSign,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PermissionGuard } from "./PermissionGuard";

interface AdminDashboardSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const navigationItems = [
  {
    title: "Visão Geral",
    items: [
      {
        title: "Dashboard",
        href: "/admin/dashboard",
        icon: LayoutDashboard,
        alwaysVisible: true,
      },
    ],
  },
  {
    title: "Gestão",
    items: [
      {
        title: "Administradores",
        href: "/admin/dashboard/admins",
        icon: ShieldCheck,
        permission: "admins.view",
      },
      {
        title: "Organizações",
        href: "/admin/dashboard/organizations",
        icon: Building2,
        permission: "organizations.view",
      },
      {
        title: "Conjuntos de Permissões",
        href: "/admin/dashboard/permission-sets",
        icon: Key,
        permission: "permissions.manage",
      },
      {
        title: "Produtos",
        href: "/admin/dashboard/products",
        icon: Package,
        permission: "products.manage",
      },
      {
        title: "Assinaturas",
        href: "/admin/dashboard/subscriptions",
        icon: CreditCard,
        permission: "subscriptions.manage",
      },
      {
        title: "Pagamentos",
        href: "/admin/dashboard/payments",
        icon: DollarSign,
        permission: "subscriptions.manage",
      },
    ],
  },
  {
    title: "Sistema",
    items: [
      {
        title: "Configurações",
        href: "/admin/dashboard/settings",
        icon: Settings,
        permission: "settings.view",
      },
    ],
  },
];

export function AdminDashboardSidebar({
  isOpen,
  onClose,
}: AdminDashboardSidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile sidebar */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 transform bg-background border-r transition-transform duration-300 ease-in-out lg:hidden",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Mobile header */}
          <div className="flex h-16 items-center justify-between px-4 border-b">
            <h2 className="text-lg font-semibold">Painel Admin</h2>
            <Button aria-label="Fechar menu" variant="ghost" size="icon" onClick={onClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Mobile navigation */}
          <nav className="flex-1 overflow-y-auto px-4 py-4">
            <NavigationContent pathname={pathname} />
          </nav>
        </div>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-64 lg:flex-col">
        <div className="flex h-full flex-col bg-background border-r">
          {/* Desktop header */}
          <div className="flex h-16 items-center px-4 border-b">
            <h2 className="text-lg font-semibold">Painel Admin</h2>
          </div>

          {/* Desktop navigation */}
          <nav className="flex-1 overflow-y-auto px-4 py-4">
            <NavigationContent pathname={pathname} />
          </nav>
        </div>
      </div>
    </>
  );
}

function NavigationContent({ pathname }: { pathname: string }) {
  return (
    <div className="space-y-6">
      {navigationItems.map((section) => {
        // Filter items that have at least one visible item
        const visibleItems = section.items.filter(
          (item) => "alwaysVisible" in item || "permission" in item
        );

        if (visibleItems.length === 0) return null;

        return (
          <div key={section.title}>
            <h3 className="mb-2 px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {section.title}
            </h3>
            <div className="space-y-1">
              {section.items.map((item) => {
                const isActive = pathname === item.href;
                const navButton = (
                  <Link key={item.href} href={item.href}>
                    <Button
                      variant={isActive ? "secondary" : "ghost"}
                      className={cn(
                        "w-full justify-start",
                        isActive && "bg-secondary text-secondary-foreground"
                      )}
                    >
                      <item.icon className="mr-2 h-4 w-4" />
                      {item.title}
                    </Button>
                  </Link>
                );

                // Always show items marked as alwaysVisible
                if ("alwaysVisible" in item && item.alwaysVisible) {
                  return navButton;
                }

                // Wrap with permission guard for items with permission requirements
                if ("permission" in item && item.permission) {
                  return (
                    <PermissionGuard
                      key={item.href}
                      permission={item.permission}
                    >
                      {navButton}
                    </PermissionGuard>
                  );
                }

                return navButton;
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

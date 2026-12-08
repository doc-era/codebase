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
import Image from "next/image";
import { iconButtonClass } from "@/components/customers/ui";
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
          "fixed inset-y-0 left-0 z-50 w-[15.5rem] transform border-r border-de-border bg-de-surface font-de-sans transition-transform duration-300 ease-in-out lg:hidden",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Mobile header */}
          <div className="flex h-14 items-center justify-between border-b border-de-border px-4">
            <SidebarTitle />
            <button type="button" aria-label="Fechar menu" className={iconButtonClass} onClick={onClose}>
              <X />
            </button>
          </div>

          {/* Mobile navigation */}
          <nav aria-label="Menu do painel admin" className="flex-1 overflow-y-auto px-2 py-2">
            <NavigationContent pathname={pathname} />
          </nav>
        </div>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-[15.5rem] lg:flex-col">
        <div className="flex h-full flex-col border-r border-de-border bg-de-surface font-de-sans">
          {/* Desktop header */}
          <div className="flex h-14 items-center border-b border-de-border px-4">
            <SidebarTitle />
          </div>

          {/* Desktop navigation */}
          <nav aria-label="Menu do painel admin" className="flex-1 overflow-y-auto px-2 py-2">
            <NavigationContent pathname={pathname} />
          </nav>
        </div>
      </div>
    </>
  );
}

function SidebarTitle() {
  return (
    <span className="flex items-center gap-2.5">
      <Image src="/logo/docera/mark-navy.png" alt="" width={27} height={28} className="h-7 w-auto dark:hidden" />
      <Image src="/logo/docera/mark-white.png" alt="" width={27} height={28} className="hidden h-7 w-auto dark:block" />
      <span className="font-de-display text-[15px] leading-[22px] font-semibold text-de-ink">Painel Admin</span>
    </span>
  );
}

function NavigationContent({ pathname }: { pathname: string }) {
  return (
    <div className="flex flex-col gap-1">
      {navigationItems.map((section) => {
        // Filter items that have at least one visible item
        const visibleItems = section.items.filter(
          (item) => "alwaysVisible" in item || "permission" in item
        );

        if (visibleItems.length === 0) return null;

        return (
          <div key={section.title} className="flex flex-col gap-0.5 py-1">
            <h3 className="m-0 px-2.5 pt-2 pb-1.5 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-subtle uppercase">
              {section.title}
            </h3>
            {section.items.map((item) => {
              const isActive = pathname === item.href;
              const navButton = (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex h-[34px] items-center gap-2.5 rounded-de-md px-2.5 text-[13px] leading-[18px] font-medium text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring",
                    isActive && "bg-de-brand-soft text-de-ink hover:bg-de-brand-soft"
                  )}
                >
                  <item.icon
                    className={cn("size-4 shrink-0", isActive && "text-de-brand-ink")}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {item.title}
                </Link>
              );

              // Always show items marked as alwaysVisible
              if ("alwaysVisible" in item && item.alwaysVisible) {
                return navButton;
              }

              // Wrap with permission guard for items with permission requirements
              if ("permission" in item && item.permission) {
                return (
                  <PermissionGuard key={item.href} permission={item.permission}>
                    {navButton}
                  </PermissionGuard>
                );
              }

              return navButton;
            })}
          </div>
        );
      })}
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Home,
  Package,
  Users,
  ShoppingCart,
  BarChart3,
  Settings,
  ChefHat,
  Clock,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface DashboardSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const navigationItems = [
  {
    title: "Visão Geral",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: Home,
      },
    ],
  },
  {
    title: "Pedidos",
    items: [
      {
        title: "Todos os Pedidos",
        href: "/dashboard/orders",
        icon: ShoppingCart,
      },
      {
        title: "Pedidos Pendentes",
        href: "/dashboard/orders/pending",
        icon: Clock,
      },
    ],
  },
  {
    title: "Cozinheiros",
    items: [
      {
        title: "Todos os Cozinheiros",
        href: "/dashboard/chefs",
        icon: ChefHat,
      },
      {
        title: "Avaliações",
        href: "/dashboard/chefs/reviews",
        icon: BarChart3,
      },
    ],
  },
  {
    title: "Produtos",
    items: [
      {
        title: "Cardápio",
        href: "/dashboard/menu",
        icon: Package,
      },
      {
        title: "Categorias",
        href: "/dashboard/categories",
        icon: Package,
      },
    ],
  },
  {
    title: "Usuários",
    items: [
      {
        title: "Clientes",
        href: "/dashboard/customers",
        icon: Users,
      },
    ],
  },
  {
    title: "Sistema",
    items: [
      {
        title: "Configurações",
        href: "/dashboard/settings",
        icon: Settings,
      },
    ],
  },
];

export function DashboardSidebar({ isOpen, onClose }: DashboardSidebarProps) {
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
            <h2 className="text-lg font-semibold">Doc Era Admin</h2>
            <Button variant="ghost" size="icon" onClick={onClose}>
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
            <h2 className="text-lg font-semibold">Doc Era Admin</h2>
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
      {navigationItems.map((section) => (
        <div key={section.title}>
          <h3 className="mb-2 px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {section.title}
          </h3>
          <div className="space-y-1">
            {section.items.map((item) => {
              const isActive = pathname === item.href;
              return (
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
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

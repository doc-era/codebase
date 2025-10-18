"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Settings, Users, Shield, Building2, CreditCard } from "lucide-react";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { Separator } from "@/components/ui/separator";

const settingsSections = [
  {
    id: "general",
    label: "Geral",
    icon: Settings,
    permission: null,
  },
  {
    id: "permissions",
    label: "Permissões",
    icon: Shield,
    permission: "permissions.manage",
  },
  {
    id: "members",
    label: "Membros",
    icon: Users,
    permission: "members.view",
  },
  {
    id: "departments",
    label: "Departamentos",
    icon: Building2,
    permission: "settings.view",
  },
  {
    id: "subscription",
    label: "Assinatura",
    icon: CreditCard,
    permission: null,
  },
];

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const pathname = usePathname();
  const orgId = params.orgId as string;

  const isActive = (sectionId: string) => {
    const sectionPath = `/dashboard/${orgId}/settings/${sectionId}`;
    return (
      pathname === sectionPath ||
      (sectionId === "general" && pathname === `/dashboard/${orgId}/settings`)
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Configurações</h1>
        <p className="text-muted-foreground">
          Gerencie as configurações e preferências da sua organização
        </p>
      </div>

      <Separator />

      <div className="flex gap-6">
        {/* Sidebar de navegação */}
        <nav className="w-56 flex-shrink-0">
          <div className="space-y-1">
            {settingsSections.map((section) => {
              const href = `/dashboard/${orgId}/settings/${section.id}`;

              const NavItem = (
                <Link
                  key={section.id}
                  href={href}
                  className={cn(
                    "w-full flex items-center gap-3 rounded-lg px-3 py-2 text-lg font-medium transition-colors",
                    isActive(section.id)
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-secondary/50 hover:text-secondary-foreground"
                  )}
                >
                  <section.icon className="!size-5" />
                  {section.label}
                </Link>
              );

              if (section.permission) {
                return (
                  <OrganizationPermissionGuard
                    key={section.id}
                    permission={section.permission}
                  >
                    {NavItem}
                  </OrganizationPermissionGuard>
                );
              }

              return NavItem;
            })}
          </div>
        </nav>

        {/* Conteúdo */}
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}

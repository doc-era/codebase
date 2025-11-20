"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Settings,
  Users,
  Shield,
  CreditCard,
  GitBranch,
  Tag,
  FileKey,
  PenTool,
  ListChecks,
} from "lucide-react";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  OrganizationProductSlugs,
  useOrganizationProduct,
} from "../../../../hooks/use-product";
import { use } from "react";

const settingsSections = [
  {
    id: "general",
    label: "Geral",
    icon: Settings,
    permission: null,
  },
  {
    id: "certificates",
    label: "Certificados",
    icon: FileKey,
    permission: null,
  },
  {
    id: "signatures",
    label: "Assinaturas",
    icon: PenTool,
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
    id: "workflows",
    label: "Workflows",
    icon: GitBranch,
    permission: "workflows.read",
    productSlug: "document-workflows",
  },
  {
    id: "document-types",
    label: "Tipos de Documento",
    icon: Tag,
    permission: "document-types.read",
  },
  {
    id: "customer-fields",
    label: "Campos de Clientes",
    icon: ListChecks,
    permission: "customers.manage_fields",
    productSlug: "customer-management",
  },
  {
    id: "subscription",
    label: "Assinatura",
    icon: CreditCard,
    permission: "billing.view",
  },
];

type Props = {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
};
export default function SettingsLayout({ children, params }: Props) {
  const { orgId } = use(params);
  const pathname = usePathname();
  const router = useRouter();

  const hasProduct = useOrganizationProduct(orgId);

  const isActive = (sectionId: string) => {
    const sectionPath = `/dashboard/${orgId}/settings/${sectionId}`;
    return (
      pathname === sectionPath ||
      (sectionId === "general" && pathname === `/dashboard/${orgId}/settings`)
    );
  };

  // Determinar seção atual baseado na URL
  const currentSection = pathname.split("/").pop() || "general";

  return (
    <div className="space-y-6 @container overflow-x-hidden">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />

        <div className="relative space-y-1 sm:space-y-2">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
            <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
              Configurações
            </span>
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Gerencie as configurações e preferências da sua organização
          </p>
        </div>
      </div>

      {/* Mobile: Tabs para navegação */}
      <div className="@[900px]:hidden">
        <Tabs value={currentSection} className="w-full">
          <TabsList className="grid w-full grid-cols-2 @[600px]:grid-cols-4 h-auto p-1.5 bg-muted/30 rounded-lg shadow-sm">
            {settingsSections
              .filter(
                (section) =>
                  !section.productSlug ||
                  hasProduct(section.productSlug as OrganizationProductSlugs)
              )
              .map((section) => {
              const NavItem = (
                <TabsTrigger
                  key={section.id}
                  value={section.id}
                  onClick={() =>
                    router.push(`/dashboard/${orgId}/settings/${section.id}`)
                  }
                  className="flex flex-col items-center gap-1.5 py-3 px-2 h-auto min-h-[60px] @[600px]:flex-row @[600px]:gap-2 @[600px]:py-2.5 @[600px]:min-h-auto transition-all duration-200 data-[state=active]:shadow-sm"
                >
                  <section.icon className="h-5 w-5 @[600px]:h-4 @[600px]:w-4 transition-colors duration-200" />
                  <span className="text-xs font-medium @[600px]:text-sm @[700px]:text-base transition-colors duration-200">
                    {section.label}
                  </span>
                </TabsTrigger>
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
          </TabsList>
        </Tabs>

        <div className="mt-6 min-w-0">{children}</div>
      </div>

      {/* Desktop: Sidebar + Content */}
      <div className="hidden @[900px]:flex gap-6">
        {/* Sidebar de navegação */}
        <nav className="w-56 flex-shrink-0">
          <div className="space-y-1.5 p-1">
            {settingsSections
              .filter(
                (section) =>
                  !section.productSlug ||
                  hasProduct(section.productSlug as OrganizationProductSlugs)
              )
              .map((section) => {
                const href = `/dashboard/${orgId}/settings/${section.id}`;
                const active = isActive(section.id);

                const NavItem = (
                  <Link
                    key={section.id}
                    href={href}
                    className={cn(
                      "group relative w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm sm:text-base font-medium transition-all duration-200",
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                    )}
                  >
                    {/* Indicador visual refinado para item ativo */}
                    {active && (
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-r-full" />
                    )}
                    <section.icon
                      className={cn(
                        "!size-5 transition-colors duration-200",
                        active
                          ? "text-primary-foreground"
                          : "text-muted-foreground group-hover:text-foreground"
                      )}
                    />
                    <span className="flex-1">{section.label}</span>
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

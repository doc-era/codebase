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
} from "lucide-react";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { Separator } from "@/components/ui/separator";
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
      <div>
        <h1 className="text-2xl @[600px]:text-3xl font-bold">Configurações</h1>
        <p className="text-sm text-muted-foreground">
          Gerencie as configurações e preferências da sua organização
        </p>
      </div>

      <Separator />

      {/* Mobile: Tabs para navegação */}
      <div className="@[900px]:hidden">
        <Tabs value={currentSection} className="w-full">
          <TabsList className="grid w-full grid-cols-2 @[600px]:grid-cols-4 h-auto p-1">
            {settingsSections.map((section) => {
              const NavItem = (
                <TabsTrigger
                  key={section.id}
                  value={section.id}
                  onClick={() =>
                    router.push(`/dashboard/${orgId}/settings/${section.id}`)
                  }
                  className="flex flex-col items-center gap-1 py-3 px-2 h-auto min-h-[60px] @[600px]:flex-row @[600px]:gap-2 @[600px]:py-2 @[600px]:min-h-auto"
                >
                  <section.icon className="h-5 w-5 @[600px]:h-4 @[600px]:w-4" />
                  <span className="text-xs font-medium @[600px]:text-sm @[700px]:text-base">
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
          <div className="space-y-1">
            {settingsSections
              .filter(
                (section) =>
                  !section.productSlug ||
                  hasProduct(section.productSlug as OrganizationProductSlugs)
              )
              .map((section) => {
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

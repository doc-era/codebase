"use client";

import { use } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { useState } from "react";
import { CustomerFieldsList } from "@/components/settings/customer-fields/CustomerFieldsList";
import { CreateCustomerFieldDialog } from "@/components/settings/customer-fields/CreateCustomerFieldDialog";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useOrganizationProduct } from "@/hooks/use-product";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function CustomerFieldsPage({ params }: Props) {
  const { orgId } = use(params);
  const [search, setSearch] = useState("");
  const hasProduct = useOrganizationProduct(orgId);

  if (!hasProduct("customer-management")) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-muted-foreground">
            O produto Gestão de Clientes não está ativo para esta organização.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />

        <div className="relative space-y-1 sm:space-y-2">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
            <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
              Campos Personalizados de Clientes
            </span>
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Configure campos personalizados para adicionar informações extras
            aos seus clientes
          </p>
        </div>
      </div>

      <Card variant="elevated">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Campos Personalizados</CardTitle>
              <CardDescription>
                Crie e gerencie campos personalizados que aparecerão no cadastro
                de clientes.
              </CardDescription>
            </div>
            <OrganizationPermissionGuard permission="customers.manage_fields">
              <CreateCustomerFieldDialog organizationId={orgId} />
            </OrganizationPermissionGuard>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Pesquisar campos..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 transition-all duration-200"
            />
          </div>

          <CustomerFieldsList organizationId={orgId} search={search} />
        </CardContent>
      </Card>
    </div>
  );
}

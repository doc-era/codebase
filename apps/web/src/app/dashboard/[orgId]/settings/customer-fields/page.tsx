"use client";

import { use, useState } from "react";
import { Lock } from "lucide-react";
import { Panel } from "@/components/de";
import { Notice, SearchField } from "@/components/customers/ui";
import { SettingsHeader } from "@/components/settings/SettingsSection";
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
      <Notice icon={<Lock strokeWidth={1.75} />} title="Gestão de clientes não está ativa">
        O produto Gestão de Clientes não está ativo para esta organização.
      </Notice>
    );
  }

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <SettingsHeader
        title="Campos de clientes"
        description="Informações extras que aparecem no cadastro de cada cliente."
        action={
          <OrganizationPermissionGuard permission="customers.manage_fields">
            <CreateCustomerFieldDialog organizationId={orgId} />
          </OrganizationPermissionGuard>
        }
      />
      <Panel aria-label="Campos personalizados">
        <div className="flex border-b border-de-border px-4 py-3">
          <SearchField value={search} onChange={setSearch} label="Buscar campos" placeholder="Buscar campo" />
        </div>
        <CustomerFieldsList organizationId={orgId} search={search} />
      </Panel>
    </div>
  );
}

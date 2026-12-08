"use client";

import { useState } from "react";
import { Panel, PanelHeader } from "@/components/de";
import { SearchField } from "@/components/customers/ui";
import { CustomerFieldsList } from "@/components/settings/customer-fields/CustomerFieldsList";
import { CreateCustomerFieldDialog } from "@/components/settings/customer-fields/CreateCustomerFieldDialog";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

export function CustomerFieldsCard({ orgId }: { orgId: string }) {
  const [search, setSearch] = useState("");

  return (
    <Panel id="customer-fields" aria-label="Campos de clientes">
      <PanelHeader
        title="Campos de clientes"
        description="Informações extras que aparecem no cadastro de cada cliente."
        actions={
          <OrganizationPermissionGuard permission="customers.manage_fields">
            <CreateCustomerFieldDialog organizationId={orgId} />
          </OrganizationPermissionGuard>
        }
      />
      <div className="flex border-b border-de-border px-4 py-3">
        <SearchField value={search} onChange={setSearch} label="Buscar campos" placeholder="Buscar campo" />
      </div>
      <CustomerFieldsList organizationId={orgId} search={search} />
    </Panel>
  );
}

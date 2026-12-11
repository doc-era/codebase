"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Panel, PanelHeader } from "@/components/de";
import { SearchField } from "@/components/customers/ui";
import { CustomerFieldsList } from "@/components/settings/customer-fields/CustomerFieldsList";
import { CreateCustomerFieldDialog } from "@/components/settings/customer-fields/CreateCustomerFieldDialog";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

export function CustomerFieldsCard({ orgId }: { orgId: string }) {
  const t = useTranslations();
  const [search, setSearch] = useState("");

  return (
    <Panel id="customer-fields" aria-label={t("workflows.catalogs.fields.title")}>
      <PanelHeader
        title={t("workflows.catalogs.fields.title")}
        description={t("workflows.catalogs.fields.description")}
        actions={
          <OrganizationPermissionGuard permission="customers.manage_fields">
            <CreateCustomerFieldDialog organizationId={orgId} />
          </OrganizationPermissionGuard>
        }
      />
      <div className="flex border-b border-de-border px-4 py-3">
        <SearchField value={search} onChange={setSearch} label={t("workflows.catalogs.fields.searchLabel")} placeholder={t("workflows.catalogs.fields.searchPlaceholder")} />
      </div>
      <CustomerFieldsList organizationId={orgId} search={search} />
    </Panel>
  );
}

"use client";

import { use } from "react";
import { useTranslations } from "next-intl";
import { SettingsHeader } from "@/components/settings/SettingsSection";
import { DocumentTypesCard } from "@/components/settings/catalogs/DocumentTypesCard";
import { CustomerFieldsCard } from "@/components/settings/catalogs/CustomerFieldsCard";
import { CustomerFoldersCard } from "@/components/settings/catalogs/CustomerFoldersCard";
import { ClientPortalCard } from "@/components/settings/catalogs/ClientPortalCard";
import { PoliciesManagement } from "@/components/workflows/policies/PoliciesManagement";
import { RolesManagement } from "@/components/workflows/roles/RolesManagement";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { InlineError } from "@/components/de";
import { useOrganizationProducts } from "@/hooks/use-product";

type Props = {
  params: Promise<{ orgId: string }>;
};

/** Everything the organization registers for its documents and clients, one card each. */
export default function CatalogsPage({ params }: Props) {
  const t = useTranslations();
  const { orgId } = use(params);
  const { hasProduct, isError: productsFailed, refetch: retryProducts, isRefetching: isRetryingProducts } =
    useOrganizationProducts(orgId);

  const hasWorkflows = hasProduct("document-workflows");
  const hasCustomers = hasProduct("customer-management");

  return (
    <div className="flex flex-col gap-5">
      <SettingsHeader
        title={t("workflows.catalogs.page.title")}
        description={t("workflows.catalogs.page.description")}
      />
      {/* Without the plan we can't tell which module cards apply: say so instead of hiding them silently. */}
      {productsFailed && (
        <InlineError onRetry={() => retryProducts()} retrying={isRetryingProducts}>
          {t("workflows.catalogs.page.productsError")}
        </InlineError>
      )}
      {hasWorkflows && (
        <OrganizationPermissionGuard permission="workflows.read">
          <RolesManagement orgId={orgId} />
        </OrganizationPermissionGuard>
      )}
      <OrganizationPermissionGuard permission="document-types.read">
        <DocumentTypesCard orgId={orgId} />
      </OrganizationPermissionGuard>
      {hasWorkflows && (
        <OrganizationPermissionGuard permission="workflows.read">
          <PoliciesManagement orgId={orgId} />
        </OrganizationPermissionGuard>
      )}
      {hasCustomers && (
        <OrganizationPermissionGuard permission="customers.manage_fields">
          <CustomerFieldsCard orgId={orgId} />
        </OrganizationPermissionGuard>
      )}
      {hasCustomers && (
        <OrganizationPermissionGuard permission="customers.read">
          <CustomerFoldersCard orgId={orgId} />
          <ClientPortalCard orgId={orgId} />
        </OrganizationPermissionGuard>
      )}
    </div>
  );
}

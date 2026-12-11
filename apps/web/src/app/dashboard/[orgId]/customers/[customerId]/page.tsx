"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Lock } from "lucide-react";
import { CustomerProductFallback, Notice } from "@/components/customers/ui";
import { CustomerDetailsPanel } from "@/components/customers/CustomerDetailsPanel";
import { useOrganizationProducts } from "@/hooks/use-product";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useDeleteCustomerMutation } from "@/hooks/api/customers/use-delete-customer.mutation";

type Props = {
  params: Promise<{ orgId: string; customerId: string }>;
};

export default function CustomerDetailPage({ params }: Props) {
  const { orgId, customerId } = use(params);
  const t = useTranslations();
  const router = useRouter();
  const { hasPermission } = useOrganization();
  const {
    productStatus,
    refetch: retryProducts,
    isRefetching: isRetryingProducts,
  } = useOrganizationProducts(orgId);
  const customerProduct = productStatus("customer-management");

  const deleteMutation = useDeleteCustomerMutation({ organizationId: orgId });

  const canViewCustomers = hasPermission("customers.read");

  if (customerProduct !== "active") {
    return (
      <CustomerProductFallback status={customerProduct} onRetry={() => retryProducts()} retrying={isRetryingProducts} />
    );
  }

  if (!canViewCustomers) {
    return (
      <Notice icon={<Lock strokeWidth={1.75} />} title={t("customers.detail.noPermissionTitle")}>
        {t("customers.detail.noPermission")}
      </Notice>
    );
  }

  const handleDelete = () => {
    deleteMutation.mutate(customerId, {
      onSuccess: () => {
        router.push(`/dashboard/${orgId}/customers`);
      },
    });
  };

  return (
    <CustomerDetailsPanel customerId={customerId} orgId={orgId} onDelete={handleDelete} />
  );
}

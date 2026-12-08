"use client";

import { use, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { Notice } from "@/components/customers/ui";
import { CustomerDetailsPanel } from "@/components/customers/CustomerDetailsPanel";
import { useOrganizationProduct } from "@/hooks/use-product";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useDeleteCustomerMutation } from "@/hooks/api/customers/use-delete-customer.mutation";

type Props = {
  params: Promise<{ orgId: string; customerId: string }>;
};

export default function CustomerDetailPage({ params }: Props) {
  const { orgId, customerId } = use(params);
  const router = useRouter();
  const { hasPermission } = useOrganization();
  const hasProduct = useOrganizationProduct(orgId);

  const hasCustomerProduct = useMemo(
    () => hasProduct("customer-management"),
    [hasProduct]
  );

  const deleteMutation = useDeleteCustomerMutation({ organizationId: orgId });

  const canViewCustomers = hasPermission("customers.read");

  if (!hasCustomerProduct) {
    return (
      <Notice icon={<Lock strokeWidth={1.75} />} title="Gestão de clientes não está ativa">
        O produto Gestão de Clientes não está ativo para esta organização.
      </Notice>
    );
  }

  if (!canViewCustomers) {
    return (
      <Notice icon={<Lock strokeWidth={1.75} />} title="Sem permissão">
        Você não tem permissão para ver clientes.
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

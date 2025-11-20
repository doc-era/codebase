"use client";

import { use, useMemo } from "react";
import { useRouter } from "next/navigation";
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
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-muted-foreground">
            O produto Gestão de Clientes não está ativo para esta organização.
          </p>
        </div>
      </div>
    );
  }

  if (!canViewCustomers) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-muted-foreground">
            Você não tem permissão para visualizar clientes.
          </p>
        </div>
      </div>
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
    <div className="space-y-6">
      <CustomerDetailsPanel
        customerId={customerId}
        orgId={orgId}
        onDelete={handleDelete}
      />
    </div>
  );
}

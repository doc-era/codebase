import { useOrganization } from "@/contexts/OrganizationContext";

export function usePermissions() {
  const { hasPermission, currentPermissions } = useOrganization();

  return {
    hasPermission,
    permissions: currentPermissions,
    hasBillingManage: hasPermission("billing.manage"),
  };
}

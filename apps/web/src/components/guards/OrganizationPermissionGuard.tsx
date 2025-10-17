"use client";

import { useOrganization } from "@/contexts/OrganizationContext";
import { ReactNode } from "react";

type OrganizationPermissionGuardProps = {
  permission: string;
  children: ReactNode;
  fallback?: ReactNode;
};

export function OrganizationPermissionGuard({
  permission,
  children,
  fallback = null,
}: OrganizationPermissionGuardProps) {
  const { hasPermission } = useOrganization();

  if (!hasPermission(permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}


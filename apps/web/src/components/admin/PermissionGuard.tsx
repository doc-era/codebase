"use client";

import { ReactNode } from "react";
import { useAdminPermissions } from "@/contexts/AdminPermissionsContext";

interface PermissionGuardProps {
  children: ReactNode;
  permission?: string;
  anyOf?: string[];
  allOf?: string[];
  fallback?: ReactNode;
}

export function PermissionGuard({
  children,
  permission,
  anyOf,
  allOf,
  fallback = null,
}: PermissionGuardProps) {
  const { hasPermission, hasAnyPermission, hasAllPermissions, isLoading } =
    useAdminPermissions();

  // Don't render anything while loading
  if (isLoading) {
    return <>{fallback}</>;
  }

  // Check single permission
  if (permission && !hasPermission(permission)) {
    return <>{fallback}</>;
  }

  // Check any of the permissions
  if (anyOf && !hasAnyPermission(anyOf)) {
    return <>{fallback}</>;
  }

  // Check all permissions
  if (allOf && !hasAllPermissions(allOf)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

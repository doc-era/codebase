"use client";

import { createContext, useContext, ReactNode } from "react";
import { useAdminPermissionsQuery } from "@/hooks/api/admin/permissions/use-admin-permissions.query";

interface AdminPermissionsContextType {
  permissions: string[];
  isLoading: boolean;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
  hasAllPermissions: (permissions: string[]) => boolean;
}

const AdminPermissionsContext = createContext<
  AdminPermissionsContextType | undefined
>(undefined);

interface AdminPermissionsProviderProps {
  children: ReactNode;
}

export function AdminPermissionsProvider({
  children,
}: AdminPermissionsProviderProps) {
  const { data: permissions = [], isLoading } = useAdminPermissionsQuery();

  const hasPermission = (permission: string): boolean => {
    return permissions.includes(permission);
  };

  const hasAnyPermission = (permissionList: string[]): boolean => {
    return permissionList.some((permission) =>
      permissions.includes(permission)
    );
  };

  const hasAllPermissions = (permissionList: string[]): boolean => {
    return permissionList.every((permission) =>
      permissions.includes(permission)
    );
  };

  const value: AdminPermissionsContextType = {
    permissions,
    isLoading,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
  };

  return (
    <AdminPermissionsContext.Provider value={value}>
      {children}
    </AdminPermissionsContext.Provider>
  );
}

export function useAdminPermissions(): AdminPermissionsContextType {
  const context = useContext(AdminPermissionsContext);
  if (context === undefined) {
    throw new Error(
      "useAdminPermissions must be used within an AdminPermissionsProvider"
    );
  }
  return context;
}

"use client";

import { createContext, useContext, ReactNode } from "react";
import { useAdminPermissionsQuery } from "@/hooks/api/admin/permissions/use-admin-permissions.query";
import { PanelError } from "@/components/de";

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
  const {
    data: permissions = [],
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useAdminPermissionsQuery();

  // Without permissions every page would redirect away or hide its content,
  // so a failed load (401s already log out) shows a retry instead.
  if (isError && permissions.length === 0) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <PanelError
          title="Não foi possível carregar suas permissões"
          onRetry={() => refetch()}
          retrying={isRefetching}
        />
      </div>
    );
  }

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

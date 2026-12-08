"use client";

import { useListRolesQuery } from "@/hooks/api/workflows/roles/use-list-roles.query";
import { CreateRoleDialog } from "./CreateRoleDialog";
import { RoleCard } from "./RoleCard";
import { RolesEmptyState } from "./RolesEmptyState";
import { Skeleton } from "@/components/ui/skeleton";

interface RolesManagementProps {
  orgId: string;
}

export function RolesManagement({ orgId }: RolesManagementProps) {
  const { data, isLoading } = useListRolesQuery({ orgId });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid gap-4 @container">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const roles = data?.roles || [];

  return (
    <div className="space-y-6 @container">
      <div className="flex flex-col gap-3 @[600px]:flex-row @[600px]:items-center @[600px]:justify-between">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold">Cargos Organizacionais</h3>
          <p className="text-sm text-muted-foreground">
            Gerencie os cargos da sua organização
          </p>
        </div>
        <CreateRoleDialog organizationId={orgId} trigger={undefined} />
      </div>

      {roles.length > 0 ? (
        <div className="grid gap-4 @container @[800px]:grid-cols-2">
          {roles.map((role) => (
            <RoleCard key={role.id} role={role} orgId={orgId} />
          ))}
        </div>
      ) : (
        <RolesEmptyState />
      )}
    </div>
  );
}

"use client";

import { useListRolesQuery } from "@/hooks/api/workflows/roles/use-list-roles.query";
import { CreateRoleDialog } from "./CreateRoleDialog";
import { RoleCard } from "./RoleCard";
import { RolesEmptyState } from "./RolesEmptyState";
import { Plus } from "lucide-react";
import { Button, Panel, PanelError, PanelHeader, SkeletonLine } from "@/components/de";

interface RolesManagementProps {
  orgId: string;
}

export function RolesManagement({ orgId }: RolesManagementProps) {
  const { data, isLoading, isError, refetch, isRefetching } = useListRolesQuery({ orgId });

  const roles = data?.roles || [];

  return (
    <Panel aria-label="Cargos de aprovação">
      <PanelHeader
        title="Cargos de aprovação"
        description="Os cargos que aprovam cada etapa de um fluxo."
        actions={
          <CreateRoleDialog
            organizationId={orgId}
            trigger={
              <Button size="sm">
                <Plus strokeWidth={1.75} aria-hidden="true" />
                Novo cargo
              </Button>
            }
          />
        }
      />
      {isLoading ? (
        <div className="flex flex-col gap-3 p-4" aria-busy="true">
          <SkeletonLine className="h-16 w-full" />
          <SkeletonLine className="h-16 w-full" />
        </div>
      ) : isError && !data ? (
        <PanelError title="Não foi possível carregar os cargos" onRetry={refetch} retrying={isRefetching} />
      ) : roles.length > 0 ? (
        // .de-legacy-cards restyles the item cards until they are rebuilt
        <div className="de-legacy-cards @container p-4">
          <div className="grid gap-4 @[800px]:grid-cols-2">
            {roles.map((role) => (
              <RoleCard key={role.id} role={role} orgId={orgId} />
            ))}
          </div>
        </div>
      ) : (
        <RolesEmptyState />
      )}
    </Panel>
  );
}

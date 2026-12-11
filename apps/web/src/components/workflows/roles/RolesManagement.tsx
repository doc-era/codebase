"use client";

import { useTranslations } from "next-intl";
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
  const t = useTranslations();
  const { data, isLoading, isError, refetch, isRefetching } = useListRolesQuery({ orgId });

  const roles = data?.roles || [];

  return (
    <Panel aria-label={t("workflows.roles.management.title")}>
      <PanelHeader
        title={t("workflows.roles.management.title")}
        description={t("workflows.roles.management.description")}
        actions={
          <CreateRoleDialog
            organizationId={orgId}
            trigger={
              <Button size="sm">
                <Plus strokeWidth={1.75} aria-hidden="true" />
                {t("workflows.roles.management.create")}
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
        <PanelError title={t("workflows.roles.management.loadError")} onRetry={refetch} retrying={isRefetching} />
      ) : roles.length > 0 ? (
        <ul className="m-0 list-none p-0">
          {roles.map((role) => (
            <RoleCard key={role.id} role={role} orgId={orgId} />
          ))}
        </ul>
      ) : (
        <RolesEmptyState />
      )}
    </Panel>
  );
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, Shield, Users } from "lucide-react";
import { useAdminPermissions } from "@/contexts/AdminPermissionsContext";
import { usePermissionSetsListQuery } from "@/hooks/api/admin/permissions/use-permission-sets-list.query";
import { Button, Panel, PanelEmpty, PanelError, SkeletonLine } from "@/components/de";
import { ActiveBadge, PageHeader } from "@/components/customers/ui";

export default function PermissionSetsPage() {
  const router = useRouter();
  const { hasPermission, isLoading: permissionsLoading } =
    useAdminPermissions();
  const {
    data: permissionSets = [],
    isLoading: setsLoading,
    isError: setsError,
    refetch: refetchSets,
    isRefetching: setsRefetching,
  } = usePermissionSetsListQuery();

  useEffect(() => {
    // Redirect if user doesn't have permission
    if (!permissionsLoading && !hasPermission("permissions.manage")) {
      router.push("/admin/dashboard");
    }
  }, [permissionsLoading, hasPermission, router]);

  if (permissionsLoading || setsLoading) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando">
        <SkeletonLine className="h-16 w-full" />
        <SkeletonLine className="h-64 w-full" />
      </div>
    );
  }

  if (!hasPermission("permissions.manage")) {
    return null;
  }

  if (setsError) {
    return (
      <Panel>
        <PanelError
          title="Não foi possível carregar os conjuntos de permissões"
          onRetry={refetchSets}
          retrying={setsRefetching}
        />
      </Panel>
    );
  }

  const goToNew = () => router.push("/admin/dashboard/permission-sets/new");

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title="Conjuntos de Permissões"
        description="Gerencie grupos de permissões para administradores"
        actions={
          <Button variant="primary" onClick={goToNew}>
            <Plus strokeWidth={1.75} aria-hidden="true" />
            Novo Conjunto
          </Button>
        }
      />

      <Panel aria-label="Conjuntos de permissões">
        {permissionSets.length === 0 ? (
          <div className="flex flex-col items-center gap-3 pb-10">
            <PanelEmpty icon={<Users strokeWidth={1.75} />} title="Nenhum conjunto de permissões encontrado">
              Crie seu primeiro conjunto de permissões para começar
            </PanelEmpty>
            <Button size="sm" onClick={goToNew}>
              <Plus strokeWidth={1.75} aria-hidden="true" />
              Criar Conjunto
            </Button>
          </div>
        ) : (
          <ul className="m-0 list-none p-0">
            {permissionSets.map((set) => (
              <li
                key={set.id}
                className="flex flex-wrap items-center gap-3 border-t border-de-border px-4 py-3 first:border-t-0"
              >
                <span
                  className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-brand-soft text-de-brand-ink"
                  aria-hidden="true"
                >
                  <Shield className="size-4" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium break-words">{set.name}</span>
                    <ActiveBadge active={set.isActive} />
                  </div>
                  <p className="m-0 text-xs leading-4 text-de-ink-subtle">
                    {set.permissions.length} permissões
                    {set.description && ` · ${set.description}`}
                  </p>
                </div>
                <Button size="sm" onClick={() => router.push(`/admin/dashboard/permission-sets/${set.id}`)}>
                  Configurar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button, Panel, SkeletonLine } from "@/components/de";
import { ActiveBadge, PageHeader } from "@/components/customers/ui";
import { sectionTabClass, sectionTabsListClass } from "@/components/admin/detail-ui";
import { useAdminPermissions } from "@/contexts/AdminPermissionsContext";
import { usePermissionSetQuery } from "@/hooks/api/admin/permissions/use-permission-set.query";
import { usePermissionsListQuery } from "@/hooks/api/admin/permissions/use-permissions-list.query";
import { useUpdatePermissionSetMutation } from "@/hooks/api/admin/permissions/update-permission-set.mutation";
import { useDeletePermissionSetMutation } from "@/hooks/api/admin/permissions/delete-permission-set.mutation";
import { useUpdatePermissionSetPermissionsMutation } from "@/hooks/api/admin/permissions/update-permission-set-permissions.mutation";
import { useUpdatePermissionSetAdminsMutation } from "@/hooks/api/admin/permissions/update-permission-set-admins.mutation";
import { DeleteConfirmationDialog } from "@/components/admin/DeleteConfirmationDialog";
import { PanelError } from "@/components/de";
import { PermissionSetInfoTab } from "@/components/admin/permission-sets/PermissionSetInfoTab";
import { PermissionSetPermissionsTab } from "@/components/admin/permission-sets/PermissionSetPermissionsTab";
import { PermissionSetAdminsTab } from "@/components/admin/permission-sets/PermissionSetAdminsTab";
import { useAdminsListQuery } from "../../../../../hooks/api/admin/admins/use-admins-list.query";

export default function PermissionSetConfigPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const { hasPermission, isLoading: permissionsLoading } =
    useAdminPermissions();
  const { id } = use(params);

  const [selectedPermissionIds, setSelectedPermissionIds] = useState<string[]>(
    []
  );
  const [selectedAdminIds, setSelectedAdminIds] = useState<string[]>([]);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const permissionSetQuery = usePermissionSetQuery(id);
  const permissionsQuery = usePermissionsListQuery();
  const adminsQuery = useAdminsListQuery();
  const { data: permissionSet, isLoading: isLoadingSet } = permissionSetQuery;
  const { data: permissionsData, isLoading: isLoadingPermissions } =
    permissionsQuery;
  const { data: adminsData, isLoading: isLoadingAdmins } = adminsQuery;
  // Any failure blocks the page: saving with a missing list would wipe data.
  const failedQueries = [permissionSetQuery, permissionsQuery, adminsQuery].filter(
    (q) => q.isError
  );

  const updateBasicMutation = useUpdatePermissionSetMutation();
  const deleteMutation = useDeletePermissionSetMutation();
  const updatePermissionsMutation = useUpdatePermissionSetPermissionsMutation();
  const updateAdminsMutation = useUpdatePermissionSetAdminsMutation();

  // Update local state when data loads
  useEffect(() => {
    if (permissionSet) {
      setSelectedPermissionIds(permissionSet.permissions.map((p) => p.id));
      setSelectedAdminIds(permissionSet.admins.map((a) => a.id));
    }
  }, [permissionSet]);

  // Permission check
  useEffect(() => {
    if (!permissionsLoading && !hasPermission("permissions.manage")) {
      router.push("/admin/dashboard");
    }
  }, [permissionsLoading, hasPermission, router]);

  const handleUpdateBasicInfo = (data: {
    name: string;
    description: string;
    isActive: boolean;
  }) => {
    updateBasicMutation.mutate({ id, ...data });
  };

  const handleSavePermissions = () => {
    updatePermissionsMutation.mutate({
      permissionSetId: id,
      permissionIds: selectedPermissionIds,
    });
  };

  const handleSaveAdmins = () => {
    updateAdminsMutation.mutate({
      permissionSetId: id,
      adminIds: selectedAdminIds,
    });
  };

  const handleDelete = () => {
    deleteMutation.mutate(id);
  };

  if (!permissionsLoading && failedQueries.length > 0) {
    return (
      <Panel>
        <PanelError
          title="Não foi possível carregar o conjunto de permissões"
          onRetry={() => failedQueries.forEach((q) => q.refetch())}
          retrying={failedQueries.some((q) => q.isRefetching)}
        />
      </Panel>
    );
  }

  if (
    permissionsLoading ||
    isLoadingSet ||
    isLoadingPermissions ||
    isLoadingAdmins
  ) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando">
        <SkeletonLine className="h-16 w-full" />
        <SkeletonLine className="h-64 w-full" />
      </div>
    );
  }

  if (!hasPermission("permissions.manage") || !permissionSet) {
    return null;
  }

  const availablePermissions = permissionsData || [];
  const availableAdmins = adminsData?.data || [];
  const originalPermissionIds = permissionSet.permissions.map((p) => p.id);
  const originalAdminIds = permissionSet.admins.map((a) => a.id);

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title={permissionSet.name}
        crumbs={[
          { label: "Conjuntos de Permissões", href: "/admin/dashboard/permission-sets" },
          { label: permissionSet.name },
        ]}
        badge={<ActiveBadge active={permissionSet.isActive} />}
        description={permissionSet.description}
        actions={
          <Button variant="danger" size="sm" onClick={() => setDeleteDialogOpen(true)}>
            <Trash2 strokeWidth={1.75} aria-hidden="true" />
            Excluir
          </Button>
        }
      />

      {/* Content */}
      <Tabs defaultValue="info" className="gap-5">
        <TabsList className={sectionTabsListClass}>
          <TabsTrigger value="info" className={sectionTabClass}>
            Informações
          </TabsTrigger>
          <TabsTrigger value="permissions" className={sectionTabClass}>
            Permissões ({selectedPermissionIds.length})
          </TabsTrigger>
          <TabsTrigger value="admins" className={sectionTabClass}>
            Administradores ({selectedAdminIds.length})
          </TabsTrigger>
        </TabsList>

        {/* Basic Info Tab */}
        <TabsContent value="info">
          <PermissionSetInfoTab
            permissionSet={permissionSet}
            onUpdate={handleUpdateBasicInfo}
            isUpdating={updateBasicMutation.isPending}
          />
        </TabsContent>

        {/* Permissions Tab */}
        <TabsContent value="permissions">
          <PermissionSetPermissionsTab
            availablePermissions={availablePermissions}
            selectedPermissionIds={selectedPermissionIds}
            originalPermissionIds={originalPermissionIds}
            onPermissionsChange={setSelectedPermissionIds}
            onSave={handleSavePermissions}
            isSaving={updatePermissionsMutation.isPending}
          />
        </TabsContent>

        {/* Admins Tab */}
        <TabsContent value="admins">
          <PermissionSetAdminsTab
            availableAdmins={availableAdmins || []}
            selectedAdminIds={selectedAdminIds}
            originalAdminIds={originalAdminIds}
            onAdminsChange={setSelectedAdminIds}
            onSave={handleSaveAdmins}
            isSaving={updateAdminsMutation.isPending}
          />
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmationDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Excluir Conjunto de Permissões"
        description={`Tem certeza que deseja excluir "${permissionSet.name}"? Esta ação não pode ser desfeita e removerá todas as associações com administradores.`}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}

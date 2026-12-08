"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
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
      <PanelError
        title="Não foi possível carregar o conjunto de permissões"
        onRetry={() => failedQueries.forEach((q) => q.refetch())}
        retrying={failedQueries.some((q) => q.isRefetching)}
      />
    );
  }

  if (
    permissionsLoading ||
    isLoadingSet ||
    isLoadingPermissions ||
    isLoadingAdmins
  ) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/dashboard/permission-sets">
            <Button aria-label="Voltar" variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight">
                {permissionSet.name}
              </h1>
              <Badge variant={permissionSet.isActive ? "default" : "secondary"}>
                {permissionSet.isActive ? "Ativo" : "Inativo"}
              </Badge>
            </div>
            <p className="text-muted-foreground mt-2">
              {permissionSet.description}
            </p>
          </div>
        </div>
        <Button
          variant="destructive"
          size="sm"
          onClick={() => setDeleteDialogOpen(true)}
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Excluir
        </Button>
      </div>

      {/* Content */}
      <Tabs defaultValue="info" className="space-y-6">
        <TabsList>
          <TabsTrigger value="info">Informações</TabsTrigger>
          <TabsTrigger value="permissions">
            Permissões ({selectedPermissionIds.length})
          </TabsTrigger>
          <TabsTrigger value="admins">
            Administradores ({selectedAdminIds.length})
          </TabsTrigger>
        </TabsList>

        {/* Basic Info Tab */}
        <TabsContent value="info" className="space-y-4">
          <PermissionSetInfoTab
            permissionSet={permissionSet}
            onUpdate={handleUpdateBasicInfo}
            isUpdating={updateBasicMutation.isPending}
          />
        </TabsContent>

        {/* Permissions Tab */}
        <TabsContent value="permissions" className="space-y-4">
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
        <TabsContent value="admins" className="space-y-4">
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

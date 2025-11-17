"use client";

import { useState } from "react";
import { Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PermissionSetCard } from "@/components/settings/permissions/PermissionSetCard";
import { PermissionSetDialog } from "@/components/settings/permissions/PermissionSetDialog";
import { useOrganizationPermissionSetsQuery } from "@/hooks/api/organizations/use-organization-permission-sets.query";
import { useCreateOrganizationPermissionSetMutation } from "@/hooks/api/organizations/create-organization-permission-set.mutation";
import { useUpdateOrganizationPermissionSetMutation } from "@/hooks/api/organizations/update-organization-permission-set.mutation";
import { useDeleteOrganizationPermissionSetMutation } from "@/hooks/api/organizations/delete-organization-permission-set.mutation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Shield } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type PermissionSet = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  permissions: Array<{
    id: string;
    name: string;
    description: string;
    resource: string;
    action: string;
  }>;
  memberCount: number;
};

type Props = {
  orgId: string;
};
export const PermissionsSettings = ({ orgId }: Props) => {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingSet, setEditingSet] = useState<PermissionSet | null>(null);
  const [deletingSet, setDeletingSet] = useState<PermissionSet | null>(null);

  const {
    data: permissionSets,
    isLoading,
    error,
  } = useOrganizationPermissionSetsQuery(orgId, !!orgId);
  const createMutation = useCreateOrganizationPermissionSetMutation(orgId);
  const updateMutation = useUpdateOrganizationPermissionSetMutation(
    orgId,
    editingSet?.id || ""
  );
  const deleteMutation = useDeleteOrganizationPermissionSetMutation(
    orgId,
    deletingSet?.id || ""
  );

  const handleEdit = (set: PermissionSet) => {
    setEditingSet(set);
  };

  const handleDelete = (set: PermissionSet) => {
    setDeletingSet(set);
  };

  const handleConfirmDelete = async () => {
    if (!deletingSet) return;

    try {
      await deleteMutation.mutateAsync();
      setDeletingSet(null);
    } catch (error) {
      console.error("Failed to delete permission set:", error);
    }
  };

  const handleCloseDialog = () => {
    setCreateDialogOpen(false);
    setEditingSet(null);
  };

  const handleSave = async (data: {
    name: string;
    description: string;
    permissionIds: string[];
  }) => {
    try {
      if (editingSet) {
        await updateMutation.mutateAsync(data);
      } else {
        await createMutation.mutateAsync(data);
      }
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to save permission set:", error);
    }
  };

  if (!orgId || isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Erro ao carregar conjuntos de permissões. Por favor, tente novamente.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
        
        <div className="relative flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4 sm:gap-6">
          <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
              <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                Conjuntos de Permissões
              </span>
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Gerencie funções e permissões da sua organização
            </p>
          </div>
          <Button 
            onClick={() => setCreateDialogOpen(true)}
            className="w-full @[600px]:w-auto shadow-sm transition-all duration-200 hover:shadow-md"
          >
            <Plus className="mr-2 h-4 w-4" />
            Criar Conjunto de Permissões
          </Button>
        </div>
      </div>

      {permissionSets && permissionSets.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {permissionSets.map((set) => (
            <PermissionSetCard
              key={set.id}
              permissionSet={set}
              onEdit={() => handleEdit(set)}
              onDelete={() => handleDelete(set)}
            />
          ))}
        </div>
      ) : (
        <div className="py-8 sm:py-12">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Shield className="h-8 w-8 sm:h-10 sm:w-10" />
              </EmptyMedia>
              <EmptyTitle>Nenhum conjunto de permissões encontrado</EmptyTitle>
              <EmptyDescription>
                Crie seu primeiro conjunto de permissões para organizar as funções e acessos da sua organização
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      )}

      <PermissionSetDialog
        open={createDialogOpen || !!editingSet}
        onOpenChange={(open) => !open && handleCloseDialog()}
        permissionSet={editingSet}
        onSave={handleSave}
        orgId={orgId}
      />

      <AlertDialog
        open={!!deletingSet}
        onOpenChange={(open) => !open && setDeletingSet(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tem certeza?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O conjunto de permissões &quot;
              {deletingSet?.name}&quot; será removido permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Deletar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

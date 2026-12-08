"use client";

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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useDeleteRoleMutation } from "@/hooks/api/workflows/roles/use-delete-role.mutation";
import { OrganizationRole } from "@/types/approval-workflows";
import { AlertTriangle } from "lucide-react";

interface DeleteRoleDialogProps {
  role: OrganizationRole;
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteRoleDialog({
  role,
  orgId,
  open,
  onOpenChange,
}: DeleteRoleDialogProps) {
  const deleteMutation = useDeleteRoleMutation({ organizationId: orgId });

  const handleDelete = () => {
    deleteMutation.mutate(role.id, {
      onSuccess: () => {
        onOpenChange(false);
      },
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir cargo</AlertDialogTitle>
          <AlertDialogDescription>
            Você está prestes a excluir o cargo &quot;{role.name}&quot;.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Esta ação não pode ser desfeita. O cargo será removido
            permanentemente do sistema.
          </AlertDescription>
        </Alert>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleteMutation.isPending ? "Excluindo..." : "Excluir cargo"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

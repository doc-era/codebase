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
import { ApprovalPolicy } from "@/types/approval-workflows";
import { useDeleteApprovalPolicyMutation } from "@/hooks/api/workflows/policies/use-delete-approval-policy.mutation";

interface DeletePolicyDialogProps {
  policy: ApprovalPolicy;
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeletePolicyDialog({
  policy,
  orgId,
  open,
  onOpenChange,
}: DeletePolicyDialogProps) {
  const deleteMutation = useDeleteApprovalPolicyMutation({
    organizationId: orgId,
  });

  const handleDelete = () => {
    deleteMutation.mutate(policy.id, {
      onSuccess: () => {
        onOpenChange(false);
      },
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir política de aprovação</AlertDialogTitle>
          <AlertDialogDescription>
            Tem certeza que deseja excluir a política &quot;{policy.name}&quot;?
            Esta ação não pode ser desfeita e a política será removida
            permanentemente.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}


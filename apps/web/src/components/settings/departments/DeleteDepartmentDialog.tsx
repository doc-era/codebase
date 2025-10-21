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
import { useDeleteDepartmentMutation } from "@/hooks/api/organizations/departments/delete-department.mutation";
import { Department } from "@/types/department";

interface DeleteDepartmentDialogProps {
  organizationId: string;
  department: Department | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteDepartmentDialog({
  organizationId,
  department,
  open,
  onOpenChange,
}: DeleteDepartmentDialogProps) {
  const deleteMutation = useDeleteDepartmentMutation({ organizationId });

  const handleDelete = () => {
    if (!department) return;

    deleteMutation.mutate(department.id, {
      onSuccess: () => {
        onOpenChange(false);
      },
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta ação não pode ser desfeita. O departamento{" "}
            <span className="font-semibold">{department?.name}</span> será
            permanentemente deletado e todos os membros serão removidos dele.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className="bg-destructive hover:bg-destructive/90"
          >
            {deleteMutation.isPending ? "Deletando..." : "Deletar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}













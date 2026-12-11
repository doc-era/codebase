"use client";

import { useTranslations } from "next-intl";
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
  const t = useTranslations();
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
          <AlertDialogTitle>{t("workflows.roles.delete.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("workflows.roles.delete.description", { name: role.name })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            {t("workflows.roles.delete.warning")}
          </AlertDescription>
        </Alert>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            {t("workflows.roles.delete.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleteMutation.isPending
              ? t("workflows.roles.delete.submitting")
              : t("workflows.roles.delete.submit")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

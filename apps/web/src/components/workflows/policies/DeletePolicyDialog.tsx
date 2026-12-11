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
  const t = useTranslations();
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
          <AlertDialogTitle>{t("workflows.policies.delete.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("workflows.policies.delete.description", { name: policy.name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            {t("workflows.policies.delete.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleteMutation.isPending ? t("workflows.policies.delete.submitting") : t("workflows.policies.delete.submit")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}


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
import { useDeleteCustomerFieldMutation } from "@/hooks/api/customers/use-delete-customer-field.mutation";
import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";
import { Loader2 } from "lucide-react";
import { buttonClass } from "@/components/de";
import { dialogClass, dialogTitleClass } from "@/components/customers/ui";

interface DeleteCustomerFieldDialogProps {
  field: CustomerField;
  organizationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteCustomerFieldDialog({
  field,
  organizationId,
  open,
  onOpenChange,
}: DeleteCustomerFieldDialogProps) {
  const t = useTranslations();
  const deleteMutation = useDeleteCustomerFieldMutation({ organizationId });

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(field.id);
      onOpenChange(false);
    } catch {
      // Error is handled by the mutation
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className={dialogClass}>
        <AlertDialogHeader>
          <AlertDialogTitle className={dialogTitleClass}>{t("customers.fields.delete.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("customers.fields.delete.description", { name: field.name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            {t("customers.fields.delete.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className={buttonClass({ variant: "danger" })}
          >
            {deleteMutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t("customers.fields.delete.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}


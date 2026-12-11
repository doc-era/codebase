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
import { buttonClass } from "@/components/de";
import { dialogClass, dialogTitleClass } from "./ui";

interface DeleteCustomerDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  customerName: string;
  isLoading?: boolean;
}

export function DeleteCustomerDialog({
  open,
  onClose,
  onConfirm,
  customerName,
  isLoading = false,
}: DeleteCustomerDialogProps) {
  const t = useTranslations();
  return (
    <AlertDialog open={open} onOpenChange={onClose}>
      <AlertDialogContent className={dialogClass}>
        <AlertDialogHeader>
          <AlertDialogTitle className={dialogTitleClass}>{t("customers.delete.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("customers.delete.description", { name: customerName })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>{t("customers.delete.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            disabled={isLoading}
            className={buttonClass({ variant: "danger" })}
          >
            {isLoading ? t("customers.delete.deleting") : t("customers.delete.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}


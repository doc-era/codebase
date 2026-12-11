"use client";

import { Loader2 } from "lucide-react";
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
import { dialogClass, dialogTitleClass } from "../ui";

export function DeleteVersionDialog({
  versionNumber,
  isPending,
  onConfirm,
  onClose,
}: {
  /** The version to delete; the dialog is open while it is set. */
  versionNumber: number | null;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useTranslations();
  return (
    <AlertDialog open={versionNumber !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className={dialogClass}>
        <AlertDialogHeader>
          <AlertDialogTitle className={dialogTitleClass}>{t("documents.versions.deleteDialog.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("documents.versions.deleteDialog.body", { version: versionNumber ?? "" })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{t("documents.dialogs.cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} disabled={isPending} className={buttonClass({ variant: "danger" })}>
            {isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                {t("documents.versions.deleteDialog.deleting")}
              </>
            ) : (
              t("documents.versions.delete")
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

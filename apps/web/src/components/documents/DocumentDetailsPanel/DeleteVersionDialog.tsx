"use client";

import { Loader2 } from "lucide-react";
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
  return (
    <AlertDialog open={versionNumber !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className={dialogClass}>
        <AlertDialogHeader>
          <AlertDialogTitle className={dialogTitleClass}>Excluir versão?</AlertDialogTitle>
          <AlertDialogDescription>
            Tem certeza que deseja excluir a versão v{versionNumber}? Esta ação não pode ser desfeita e o arquivo será
            permanentemente removido.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} disabled={isPending} className={buttonClass({ variant: "danger" })}>
            {isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Excluindo...
              </>
            ) : (
              "Excluir"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

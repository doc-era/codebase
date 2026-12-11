"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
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
import { Button } from "@/components/de";
import { useEmptyTrashMutation } from "@/hooks/api/documents/trash";

interface EmptyTrashDialogProps {
  organizationId: string;
  /** Items currently in the trash; the button is disabled at 0. */
  total: number;
}

export function EmptyTrashDialog({ organizationId, total }: EmptyTrashDialogProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const emptyTrashMutation = useEmptyTrashMutation({ organizationId });

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} disabled={total === 0}>
        <Trash2 strokeWidth={1.75} aria-hidden="true" />
        {t("documents.trash.empty.button")}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="font-de-sans">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("documents.trash.empty.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("documents.trash.empty.description", { total })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("documents.dialogs.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                emptyTrashMutation.mutate();
                setOpen(false);
              }}
              className="bg-destructive hover:bg-destructive/90"
              disabled={emptyTrashMutation.isPending}
            >
              {t("documents.trash.empty.button")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

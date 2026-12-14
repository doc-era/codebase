"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/de";
import { useShareCustomerDocument } from "@/hooks/api/customers/use-share-customer-document.mutation";
import { dialogClass, dialogTitleClass } from "./ui";

interface ShareDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  customerId: string;
  documentId: string;
  documentName: string;
  /** The client already has portal access, so an email notice makes sense. */
  canNotify: boolean;
}

/** Confirms showing a document in the client portal, optionally warning the client by email. */
export function ShareDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  customerId,
  documentId,
  documentName,
  canNotify,
}: ShareDocumentDialogProps) {
  const t = useTranslations();
  const [notify, setNotify] = useState(false);
  const shareMutation = useShareCustomerDocument(organizationId, customerId);

  const handleOpenChange = (next: boolean) => {
    if (shareMutation.isPending) return;
    if (!next) setNotify(false);
    onOpenChange(next);
  };

  const handleConfirm = () => {
    shareMutation.mutate(
      { documentId, notify: canNotify && notify },
      {
        onSuccess: () => {
          setNotify(false);
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={`${dialogClass} sm:max-w-[460px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>{t("customers.shareDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("customers.shareDialog.description", { name: documentName })}
          </DialogDescription>
        </DialogHeader>
        {canNotify && (
          <div className="flex items-center gap-2">
            <Checkbox
              id="share-document-notify"
              checked={notify}
              onCheckedChange={(checked) => setNotify(checked === true)}
            />
            <Label htmlFor="share-document-notify" className="text-[13px] font-normal">
              {t("customers.shareDialog.notify")}
            </Label>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => handleOpenChange(false)} disabled={shareMutation.isPending}>
            {t("customers.shareDialog.cancel")}
          </Button>
          <Button variant="primary" onClick={handleConfirm} disabled={shareMutation.isPending}>
            {shareMutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {shareMutation.isPending ? t("customers.shareDialog.sharing") : t("customers.shareDialog.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

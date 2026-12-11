"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDeleteDocumentTypeMutation } from "@/hooks/api/documents/document-types/use-delete-document-type.mutation";
import { DocumentType } from "@/types/document";
import { AlertTriangle } from "lucide-react";

interface DeleteDocumentTypeDialogProps {
  organizationId: string;
  documentType: DocumentType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteDocumentTypeDialog({
  organizationId,
  documentType,
  open,
  onOpenChange,
}: DeleteDocumentTypeDialogProps) {
  const t = useTranslations();
  const deleteMutation = useDeleteDocumentTypeMutation({ organizationId });

  const handleDelete = async () => {
    await deleteMutation.mutateAsync(documentType.id);
    onOpenChange(false);
  };

  const description = t.rich("documents.documentTypes.delete.description", {
    name: documentType.name,
    strong: (chunks) => <strong>{chunks}</strong>,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            {t("documents.documentTypes.delete.title")}
          </DialogTitle>
          <DialogDescription>
            {description}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t("documents.documentTypes.delete.cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending
              ? t("documents.documentTypes.delete.confirming")
              : t("documents.documentTypes.delete.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

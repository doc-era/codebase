"use client";

import { useState, useEffect } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdateDocumentTypeMutation } from "@/hooks/api/documents/document-types/use-update-document-type.mutation";
import { DocumentType } from "@/types/document";

interface EditDocumentTypeDialogProps {
  organizationId: string;
  documentType: DocumentType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditDocumentTypeDialog({
  organizationId,
  documentType,
  open,
  onOpenChange,
}: EditDocumentTypeDialogProps) {
  const t = useTranslations();
  const [name, setName] = useState(documentType.name);

  const updateMutation = useUpdateDocumentTypeMutation({ organizationId });

  useEffect(() => {
    setName(documentType.name);
  }, [documentType.name, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || name.trim() === documentType.name) return;

    await updateMutation.mutateAsync({
      id: documentType.id,
      data: { name: name.trim() },
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{t("documents.documentTypes.edit.title")}</DialogTitle>
            <DialogDescription>
              {t("documents.documentTypes.edit.description")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">{t("documents.documentTypes.edit.nameLabel")}</Label>
              <Input
                id="name"
                placeholder={t("documents.documentTypes.edit.namePlaceholder")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("documents.documentTypes.edit.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={
                updateMutation.isPending ||
                !name.trim() ||
                name.trim() === documentType.name
              }
            >
              {updateMutation.isPending
                ? t("documents.documentTypes.edit.submitting")
                : t("documents.documentTypes.edit.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

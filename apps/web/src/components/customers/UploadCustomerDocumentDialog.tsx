"use client";

import { useEffect, useState } from "react";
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
import { Button, InlineError } from "@/components/de";
import { dialogClass, dialogTitleClass, inputClass } from "./ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { DocumentUploadDropzone } from "@/components/documents/documents/DocumentUploadDropzone";
import { FolderPicker } from "./FolderPicker";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";
import { useUploadFileMutation } from "@/hooks/api/storage/use-upload-file.mutation";
import {
  isNeedsFolderError,
  useUploadCustomerDocumentMutation,
} from "@/hooks/api/customers/use-upload-customer-document.mutation";

interface UploadCustomerDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  customerId: string;
  /** The client's folder; when set the folder picker is not needed. */
  customerFolderId: string | null | undefined;
}

export function UploadCustomerDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  customerId,
  customerFolderId,
}: UploadCustomerDocumentDialogProps) {
  const t = useTranslations();
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [folderId, setFolderId] = useState<string | undefined>();
  // The client folder can be gone (trashed); the server then asks for a folder.
  const [needsFolder, setNeedsFolder] = useState(false);

  const showPicker = !customerFolderId || needsFolder;

  const {
    data: folderTree,
    isError: foldersFailed,
    refetch: retryFolders,
    isRefetching: isRetryingFolders,
  } = useFolderTreeQuery({ organizationId, enabled: open && showPicker });

  const uploadFileMutation = useUploadFileMutation({ organizationId, folder: "documents" });
  const uploadDocumentMutation = useUploadCustomerDocumentMutation({ organizationId, customerId });

  useEffect(() => {
    if (!open) {
      setFile(null);
      setName("");
      setDescription("");
      setFolderId(undefined);
      setNeedsFolder(false);
    }
  }, [open]);

  useEffect(() => {
    if (file && !name) setName(file.name.replace(/\.[^/.]+$/, ""));
  }, [file, name]);

  const isPending = uploadFileMutation.isPending || uploadDocumentMutation.isPending;

  const handleSubmit = async () => {
    if (!file || !name.trim() || (showPicker && !folderId)) return;
    try {
      const uploaded = await uploadFileMutation.mutateAsync(file);
      await uploadDocumentMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        storageFileId: uploaded.id,
        folderId: showPicker ? folderId : undefined,
      });
      onOpenChange(false);
    } catch (error) {
      if (isNeedsFolderError(error)) setNeedsFolder(true);
      // Other errors are toasted by the mutations.
    }
  };

  const handleClose = () => {
    if (!isPending) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${dialogClass} sm:max-w-[600px] max-h-[90vh] flex flex-col gap-0 p-0`}>
        <DialogHeader className="px-6 pt-6 pb-4 border-b flex-shrink-0">
          <DialogTitle className={dialogTitleClass}>{t("customers.uploadDialog.title")}</DialogTitle>
          <DialogDescription>
            {showPicker
              ? t("customers.uploadDialog.descriptionPicker")
              : t("customers.uploadDialog.descriptionFolder")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-4">
          {showPicker && (
            <div className="space-y-2">
              <Label>
                {t("customers.uploadDialog.selectFolder")} <span className="text-de-danger">*</span>
              </Label>
              <div className="border rounded-md p-2 max-h-[200px] overflow-y-auto">
                {folderTree ? (
                  <FolderPicker nodes={folderTree} selectedId={folderId} onSelect={setFolderId} />
                ) : foldersFailed ? (
                  <InlineError onRetry={retryFolders} retrying={isRetryingFolders}>
                    {t("customers.uploadDialog.foldersError")}
                  </InlineError>
                ) : (
                  <Skeleton className="h-32 w-full" />
                )}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>
              {t("customers.uploadDialog.file")} <span className="text-de-danger">*</span>
            </Label>
            <DocumentUploadDropzone file={file} onFileSelect={setFile} disabled={isPending} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="customer-upload-name">
              {t("customers.uploadDialog.name")} <span className="text-de-danger">*</span>
            </Label>
            <Input
              className={inputClass}
              id="customer-upload-name"
              placeholder={t("customers.uploadDialog.namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="customer-upload-description">{t("customers.uploadDialog.descriptionLabel")}</Label>
            <Textarea
              id="customer-upload-description"
              placeholder={t("customers.uploadDialog.descriptionPlaceholder")}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
            />
          </div>
        </div>

        <DialogFooter className="px-6 py-4 border-t flex-shrink-0">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isPending}>
            {t("customers.uploadDialog.cancel")}
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={isPending || !file || !name.trim() || (showPicker && !folderId)}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("customers.uploadDialog.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

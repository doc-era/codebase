"use client";

import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { DocumentUploadDropzone } from "../DocumentUploadDropzone";
import { useUploadFileMutation } from "@/hooks/api/storage/use-upload-file.mutation";
import { useUploadVersionMutation } from "@/hooks/api/documents/use-upload-version.mutation";

interface UploadVersionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  documentId: string;
  documentName: string;
}

export function UploadVersionDialog({
  open,
  onOpenChange,
  organizationId,
  documentId,
  documentName,
}: UploadVersionDialogProps) {
  const t = useTranslations();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadNotes, setUploadNotes] = useState("");

  const uploadFileMutation = useUploadFileMutation({
    organizationId,
    folder: "documents",
  });
  const uploadVersionMutation = useUploadVersionMutation({
    organizationId,
    documentId,
  });

  const isSubmitting =
    uploadFileMutation.isPending || uploadVersionMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedFile) {
      alert(t("documents.dialogs.uploadVersion.selectFile"));
      return;
    }

    // First upload file to storage
    const uploadResult = await uploadFileMutation.mutateAsync(selectedFile);

    // Then create new version with uploaded file
    await uploadVersionMutation.mutateAsync({
      storageFileId: uploadResult.id,
      uploadNotes: uploadNotes || undefined,
    });

    // Reset and close
    setSelectedFile(null);
    setUploadNotes("");
    onOpenChange(false);
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setSelectedFile(null);
      setUploadNotes("");
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            {t("documents.dialogs.uploadVersion.title")}
          </DialogTitle>
          <DialogDescription>
            {t("documents.dialogs.uploadVersion.description", { name: documentName })}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {(uploadFileMutation.isError || uploadVersionMutation.isError) && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("documents.dialogs.uploadVersion.error")}
              </AlertDescription>
            </Alert>
          )}

          {/* Upload Dropzone */}
          <div className="space-y-2">
            <Label>
              {t("documents.dialogs.fields.file")} <span className="text-destructive">*</span>
            </Label>
            <DocumentUploadDropzone
              file={selectedFile}
              onFileSelect={setSelectedFile}
              disabled={isSubmitting}
            />
          </div>

          {/* Upload Notes */}
          <div className="space-y-2">
            <Label htmlFor="uploadNotes">{t("documents.dialogs.uploadVersion.notes")}</Label>
            <Textarea
              id="uploadNotes"
              placeholder={t("documents.dialogs.uploadVersion.notesPlaceholder")}
              value={uploadNotes}
              onChange={(e) => setUploadNotes(e.target.value)}
              disabled={isSubmitting}
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              {t("documents.dialogs.cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting || !selectedFile}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {uploadFileMutation.isPending
                    ? t("documents.dialogs.uploadVersion.uploading")
                    : t("documents.dialogs.uploadVersion.creating")}
                </>
              ) : (
                t("documents.dialogs.uploadVersion.submit")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

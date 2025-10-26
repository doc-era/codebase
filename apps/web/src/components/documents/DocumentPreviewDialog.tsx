"use client";

import { Download, Eye, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useGetSignedUrl } from "@/hooks/api/storage/use-get-signed-url.query";
import { useDownloadFileMutation } from "@/hooks/api/storage/use-download-file.mutation";
import { OrganizationPermissionGuard } from "../guards/OrganizationPermissionGuard";

interface DocumentPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storageFileId: string;
  mimeType: string;
  fileName: string;
}

export function DocumentPreviewDialog({
  open,
  onOpenChange,
  storageFileId,
  mimeType,
  fileName,
}: DocumentPreviewDialogProps) {
  const { data, isLoading, isError } = useGetSignedUrl({
    storageFileId,
    enabled: open,
  });

  const downloadMutation = useDownloadFileMutation();

  const isPdf = mimeType === "application/pdf";
  const isImage = mimeType.startsWith("image/");
  const canPreview = isPdf || isImage;

  const handleDownload = async () => {
    try {
      // Fetch a fresh signed URL for download
      const downloadData = await downloadMutation.mutateAsync(storageFileId);

      const link = document.createElement("a");
      link.href = downloadData.url;
      link.download = fileName;
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Failed to download file:", error);
      // Error is already handled by the mutation's onError
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[95vw] !w-[95vw] !h-[95vh] max-h-[95vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            Preview do Documento
          </DialogTitle>
          <DialogDescription>{fileName}</DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-auto">
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}

          {isError && (
            <Alert variant="destructive">
              <AlertDescription>
                Erro ao carregar preview. Tente novamente.
              </AlertDescription>
            </Alert>
          )}

          {data?.url && !canPreview && (
            <Alert>
              <AlertDescription>
                Preview não disponível para este tipo de arquivo. Use o botão
                abaixo para fazer o download.
              </AlertDescription>
            </Alert>
          )}

          {data?.url && isPdf && (
            <iframe
              src={data.url}
              className="w-full h-[calc(95vh-200px)] border rounded-lg"
              title={fileName}
            />
          )}

          {data?.url && isImage && (
            <div className="flex items-center justify-center p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.url}
                alt={fileName}
                className="max-w-full max-h-[calc(95vh-200px)] object-contain rounded-lg"
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>

          <OrganizationPermissionGuard permission="documents.download">
            <Button
              onClick={handleDownload}
              disabled={downloadMutation.isPending}
            >
              {downloadMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Baixar
            </Button>
          </OrganizationPermissionGuard>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

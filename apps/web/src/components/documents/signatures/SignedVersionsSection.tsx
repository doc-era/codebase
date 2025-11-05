"use client";

import { useState } from "react";
import { FileCheck, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { SignedVersionCard } from "./SignedVersionCard";
import { DocumentPreviewDialog } from "../preview/DocumentPreviewDialog";
import { useDownloadFileMutation } from "@/hooks/api/storage/use-download-file.mutation";
import { useSignedDocumentVersionsQuery } from "@/hooks/api/signatures/use-signed-document-versions.query";

interface SignedVersionsSectionProps {
  documentId: string;
  organizationId: string;
}

export function SignedVersionsSection({
  documentId,
  organizationId,
}: SignedVersionsSectionProps) {
  const [previewVersion, setPreviewVersion] = useState<{
    storageFileId: string;
    mimeType: string;
    fileName: string;
  } | null>(null);

  const downloadMutation = useDownloadFileMutation();

  const { data, isLoading, isError } = useSignedDocumentVersionsQuery({
    organizationId,
    documentId,
  });

  const signedVersions = data?.data || [];

  const handleDownload = async (storageFileId: string, fileName: string) => {
    try {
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
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <FileCheck className="h-5 w-5" />
        <h3 className="font-semibold">Versões Assinadas</h3>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {isError && (
        <Alert variant="destructive">
          <AlertDescription>
            Erro ao carregar versões assinadas. Tente novamente.
          </AlertDescription>
        </Alert>
      )}

      {!isLoading && !isError && (
        <>
          {signedVersions.length === 0 ? (
            <div className="text-center py-8 border rounded-md border-dashed">
              <FileCheck className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                Nenhuma versão assinada ainda
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                As versões assinadas aparecerão aqui quando as solicitações
                forem concluídas
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {signedVersions.map((version) => (
                <SignedVersionCard
                  key={version.id}
                  signedVersion={version}
                  onPreview={() =>
                    setPreviewVersion({
                      storageFileId: version.storageFileId,
                      mimeType: "application/pdf", // Assume PDF for signed documents
                      fileName: `documento-assinado-${version.id}.pdf`,
                    })
                  }
                  onDownload={() =>
                    handleDownload(
                      version.storageFileId,
                      `documento-assinado-${version.id}.pdf`
                    )
                  }
                />
              ))}
            </div>
          )}
        </>
      )}

      {previewVersion && (
        <DocumentPreviewDialog
          open={!!previewVersion}
          onOpenChange={(open) => !open && setPreviewVersion(null)}
          storageFileId={previewVersion.storageFileId}
          mimeType={previewVersion.mimeType}
          fileName={previewVersion.fileName}
        />
      )}
    </div>
  );
}

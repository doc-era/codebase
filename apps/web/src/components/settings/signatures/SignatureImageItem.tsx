"use client";

import { Button } from "@/components/ui/button";
import { Check, Trash2 } from "lucide-react";
import { useGetSignedUrl } from "@/hooks/api/storage/use-get-signed-url.query";
import { InlineError } from "@/components/de";

interface SignatureImageItemProps {
  signature: {
    id: string;
    storageFileId: string;
    type: "text" | "upload" | "draw";
    isActive: boolean;
    createdAt: string;
  };
  onSetActive: (id: string) => void;
  onDelete: (id: string) => void;
  isSettingActive: boolean;
  isDeleting: boolean;
}

export function SignatureImageItem({
  signature,
  onSetActive,
  onDelete,
  isSettingActive,
  isDeleting,
}: SignatureImageItemProps) {
  const {
    data: signedUrlData,
    isError: imageFailed,
    refetch: refetchImage,
    isRefetching: isRefetchingImage,
  } = useGetSignedUrl({
    storageFileId: signature.storageFileId,
    enabled: !!signature.storageFileId,
  });

  return (
    <div className="border rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {signature.isActive && <Check className="h-4 w-4 text-de-success" />}
          <span className="text-sm font-medium capitalize">
            {signature.type}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {!signature.isActive && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onSetActive(signature.id)}
              disabled={isSettingActive}
            >
              Ativar
            </Button>
          )}
          <Button
            aria-label="Excluir assinatura"
            variant="ghost"
            size="icon"
            onClick={() => onDelete(signature.id)}
            disabled={isDeleting}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {signedUrlData?.url && (
        <div className="border rounded p-2 bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={signedUrlData.url}
            alt="Assinatura"
            className="max-w-full h-auto max-h-32"
          />
        </div>
      )}
      {imageFailed && !signedUrlData && (
        <InlineError onRetry={() => refetchImage()} retrying={isRefetchingImage}>
          Não foi possível carregar a imagem.
        </InlineError>
      )}
      <p className="text-xs text-muted-foreground">
        Criada em {new Date(signature.createdAt).toLocaleDateString("pt-BR")}
      </p>
    </div>
  );
}

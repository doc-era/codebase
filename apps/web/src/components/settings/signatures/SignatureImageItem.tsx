"use client";

import { Trash2 } from "lucide-react";
import { useGetSignedUrl } from "@/hooks/api/storage/use-get-signed-url.query";
import { Badge, Button, InlineError } from "@/components/de";
import { iconButtonClass } from "@/components/customers/ui";
import { signaturePreviewClass } from "./constants";

const TYPE_LABELS: Record<string, string> = {
  text: "Texto",
  upload: "Imagem",
  draw: "Desenho",
};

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
    <li className="flex flex-col gap-3 border-t border-de-border px-5 py-4 first:border-t-0">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{TYPE_LABELS[signature.type] ?? signature.type}</span>
            {signature.isActive && <Badge tone="success">Ativa</Badge>}
          </div>
          <p className="m-0 text-xs leading-4 text-de-ink-subtle">
            Criada em {new Date(signature.createdAt).toLocaleDateString("pt-BR")}
          </p>
        </div>
        {!signature.isActive && (
          <Button size="sm" onClick={() => onSetActive(signature.id)} disabled={isSettingActive}>
            Ativar
          </Button>
        )}
        <button
          type="button"
          aria-label="Excluir assinatura"
          className={iconButtonClass}
          onClick={() => onDelete(signature.id)}
          disabled={isDeleting}
        >
          <Trash2 />
        </button>
      </div>
      {signedUrlData?.url && (
        <div className={signaturePreviewClass}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={signedUrlData.url} alt="Assinatura" className="h-auto max-h-32 max-w-full" />
        </div>
      )}
      {imageFailed && !signedUrlData && (
        <InlineError onRetry={() => refetchImage()} retrying={isRefetchingImage}>
          Não foi possível carregar a imagem.
        </InlineError>
      )}
    </li>
  );
}

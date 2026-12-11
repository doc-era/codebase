"use client";

import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import type { MessageKey } from "@doc-era/i18n";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { useGetSignedUrl } from "@/hooks/api/storage/use-get-signed-url.query";
import { Badge, Button, InlineError } from "@/components/de";
import { iconButtonClass } from "@/components/customers/ui";
import { signaturePreviewClass } from "./constants";

const TYPE_LABELS: Record<"text" | "upload" | "draw", MessageKey> = {
  text: "signing.settings.typeText",
  upload: "signing.settings.typeUpload",
  draw: "signing.settings.typeDraw",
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
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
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
            <span className="font-medium">{TYPE_LABELS[signature.type] ? t(TYPE_LABELS[signature.type]) : signature.type}</span>
            {signature.isActive && <Badge tone="success">{t("signing.settings.active")}</Badge>}
          </div>
          <p className="m-0 text-xs leading-4 text-de-ink-subtle">
            {t("signing.settings.createdOn", {
              date: format(new Date(signature.createdAt), "P", { locale: dateLocale }),
            })}
          </p>
        </div>
        {!signature.isActive && (
          <Button size="sm" onClick={() => onSetActive(signature.id)} disabled={isSettingActive}>
            {t("signing.settings.activate")}
          </Button>
        )}
        <button
          type="button"
          aria-label={t("signing.settings.delete")}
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
          <img src={signedUrlData.url} alt={t("signing.settings.imageAlt")} className="h-auto max-h-32 max-w-full" />
        </div>
      )}
      {imageFailed && !signedUrlData && (
        <InlineError onRetry={() => refetchImage()} retrying={isRefetchingImage}>
          {t("signing.settings.imageFailed")}
        </InlineError>
      )}
    </li>
  );
}

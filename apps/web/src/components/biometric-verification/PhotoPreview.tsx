"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/de";
import { Notice, StepFrame } from "./StepFrame";

interface PhotoPreviewProps {
  documentPhoto: File | null;
  selfiePhoto: File | null;
  onRetakeDocument: () => void;
  onRetakeSelfie: () => void;
  onSubmit: () => void;
  error: string | null;
  inModal?: boolean;
}

function usePreview(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url;
}

function Shot({ label, src, onRetake }: { label: string; src: string | null; onRetake: () => void }) {
  const t = useTranslations();
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-2">
      <div className="aspect-[4/3] overflow-hidden rounded-de-md border border-de-border bg-de-surface-sunken">
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={label} className="block size-full object-cover" />
        )}
      </div>
      <figcaption className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium">{label}</span>
        <Button variant="ghost" size="sm" onClick={onRetake}>
          <RotateCcw strokeWidth={1.75} aria-hidden="true" />
          {t("signing.biometric.preview.retake")}
        </Button>
      </figcaption>
    </figure>
  );
}

export function PhotoPreview({
  documentPhoto,
  selfiePhoto,
  onRetakeDocument,
  onRetakeSelfie,
  onSubmit,
  error,
  inModal = false,
}: PhotoPreviewProps) {
  const t = useTranslations();
  const documentPreview = usePreview(documentPhoto);
  const selfiePreview = usePreview(selfiePhoto);

  return (
    <StepFrame
      step={3}
      inModal={inModal}
      wide
      title={t("signing.biometric.preview.title")}
      description={t("signing.biometric.preview.description")}
    >
      {error && <Notice tone="danger">{error}</Notice>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Shot label={t("signing.biometric.preview.document")} src={documentPreview} onRetake={onRetakeDocument} />
        <Shot label={t("signing.biometric.preview.selfie")} src={selfiePreview} onRetake={onRetakeSelfie} />
      </div>

      <Notice>{t("signing.biometric.preview.notice")}</Notice>

      <Button variant="primary" size="lg" className="w-full" onClick={onSubmit} disabled={!documentPhoto || !selfiePhoto}>
        <Send strokeWidth={1.75} aria-hidden="true" />
        {t("signing.biometric.preview.submit")}
      </Button>
    </StepFrame>
  );
}

"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CameraCapture } from "./CameraCapture";
import { PhotoPreview } from "./PhotoPreview";
import { VerificationResult } from "./VerificationResult";
import { useSubmitBiometricVerificationMutation } from "@/hooks/api/biometric-verification";
import { toast } from "sonner";
import { IdCard, Loader2, ScanFace } from "lucide-react";
import { Button } from "@/components/de";
import { Notice, StepFrame } from "./StepFrame";

type Step =
  | "welcome"
  | "document"
  | "selfie"
  | "preview"
  | "processing"
  | "result";

interface BiometricVerificationFlowProps {
  token: string;
  onComplete?: (verificationId: string) => void;
  inModal?: boolean;
}

export function BiometricVerificationFlow({
  token,
  onComplete,
  inModal = false,
}: BiometricVerificationFlowProps) {
  const t = useTranslations();
  const [step, setStep] = useState<Step>("welcome");
  const [documentPhoto, setDocumentPhoto] = useState<File | null>(null);
  const [selfiePhoto, setSelfiePhoto] = useState<File | null>(null);
  const [result, setResult] = useState<{
    success: boolean;
    isMatch: boolean | null;
    similarityScore: number | null;
    verificationId: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submitMutation = useSubmitBiometricVerificationMutation();

  const handleDocumentCapture = (file: File) => {
    setDocumentPhoto(file);
    setStep("selfie");
  };

  const handleSelfieCapture = (file: File) => {
    setSelfiePhoto(file);
    setStep("preview");
  };

  const handleRetakeDocument = () => {
    setDocumentPhoto(null);
    setStep("document");
  };

  const handleRetakeSelfie = () => {
    setSelfiePhoto(null);
    setStep("selfie");
  };

  const handleSubmit = async () => {
    if (!documentPhoto || !selfiePhoto) {
      const message = t("signing.biometric.flow.bothPhotos");
      setError(message);
      toast.error(message);
      return;
    }

    setStep("processing");
    setError(null);

    try {
      const data = await submitMutation.mutateAsync({
        token,
        documentPhoto,
        selfie: selfiePhoto,
      });

      setResult(data);
      setStep("result");

      if (data.isMatch) {
        toast.success(t("signing.biometric.flow.approved"));
        // If onComplete callback is provided (modal context), call it
        if (onComplete) {
          onComplete(data.verificationId);
        }
      } else {
        toast.error(t("signing.biometric.flow.rejected"));
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : t("signing.biometric.flow.unknownError");
      setError(errorMessage);
      setStep("preview");
      toast.error(t("signing.biometric.flow.error", { message: errorMessage }));
    }
  };

  if (step === "welcome") {
    return (
      <StepFrame
        inModal={inModal}
        title={t("signing.biometric.flow.welcome.title")}
        description={t("signing.biometric.flow.welcome.description")}
      >
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {[
            { icon: IdCard, title: t("signing.biometric.flow.welcome.documentTitle"), text: t("signing.biometric.flow.welcome.documentText") },
            { icon: ScanFace, title: t("signing.biometric.flow.welcome.selfieTitle"), text: t("signing.biometric.flow.welcome.selfieText") },
          ].map(({ icon: Icon, title, text }, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-de-md bg-de-brand-soft text-de-brand-ink">
                <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5 pt-0.5">
                <span className="font-medium">
                  {i + 1}. {title}
                </span>
                <span className="text-[13px] text-de-ink-muted">{text}</span>
              </div>
            </li>
          ))}
        </ol>

        <Notice>{t("signing.biometric.flow.welcome.notice")}</Notice>

        <Button variant="primary" size="lg" className="w-full" onClick={() => setStep("document")}>
          {t("signing.biometric.flow.welcome.start")}
        </Button>
      </StepFrame>
    );
  }

  if (step === "document") {
    return (
      <CameraCapture
        step={1}
        kind="document"
        title={t("signing.biometric.flow.document.title")}
        description={t("signing.biometric.flow.document.description")}
        onCapture={handleDocumentCapture}
        onCancel={() => setStep("welcome")}
        inModal={inModal}
      />
    );
  }

  if (step === "selfie") {
    return (
      <CameraCapture
        step={2}
        kind="selfie"
        title={t("signing.biometric.flow.selfie.title")}
        description={t("signing.biometric.flow.selfie.description")}
        onCapture={handleSelfieCapture}
        onCancel={handleRetakeDocument}
        useFrontCamera
        inModal={inModal}
      />
    );
  }

  if (step === "preview") {
    return (
      <PhotoPreview
        documentPhoto={documentPhoto}
        selfiePhoto={selfiePhoto}
        onRetakeDocument={handleRetakeDocument}
        onRetakeSelfie={handleRetakeSelfie}
        onSubmit={handleSubmit}
        error={error}
        inModal={inModal}
      />
    );
  }

  if (step === "processing") {
    return (
      <StepFrame step={3} inModal={inModal} title={t("signing.biometric.flow.processing.title")}>
        <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
          <Loader2 className="size-8 animate-spin text-de-brand" aria-hidden="true" />
          <p className="m-0 text-de-ink-muted">{t("signing.biometric.flow.processing.description")}</p>
        </div>
      </StepFrame>
    );
  }

  if (step === "result" && result) {
    return <VerificationResult result={result} inModal={inModal} />;
  }

  return null;
}

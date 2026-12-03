"use client";

import { useState } from "react";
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
      setError("Por favor, capture ambas as fotos");
      toast.error("Por favor, capture ambas as fotos");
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
        toast.success("Verificação biométrica aprovada!");
        // If onComplete callback is provided (modal context), call it
        if (onComplete) {
          onComplete(data.verificationId);
        }
      } else {
        toast.error("Verificação biométrica reprovada");
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Erro desconhecido";
      setError(errorMessage);
      setStep("preview");
      toast.error(`Erro: ${errorMessage}`);
    }
  };

  if (step === "welcome") {
    return (
      <StepFrame
        inModal={inModal}
        title="Confirme sua identidade"
        description="Antes de assinar, precisamos confirmar que é você. Leva cerca de um minuto e usa a câmera deste aparelho."
      >
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {[
            { icon: IdCard, title: "Foto do documento", text: "RG, CNH ou outro documento oficial com foto." },
            { icon: ScanFace, title: "Uma selfie", text: "Para comparar com a foto do documento." },
          ].map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex items-start gap-3">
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

        <Notice>Procure um lugar bem iluminado e tire o documento da capa plástica para evitar reflexos.</Notice>

        <Button variant="primary" size="lg" className="w-full" onClick={() => setStep("document")}>
          Começar
        </Button>
      </StepFrame>
    );
  }

  if (step === "document") {
    return (
      <CameraCapture
        step={1}
        kind="document"
        title="Foto do documento"
        description="Enquadre a frente do documento inteiro, com a foto e os dados legíveis."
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
        title="Selfie"
        description="Olhe para a câmera com o rosto inteiro dentro da moldura, sem óculos escuros ou boné."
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
      <StepFrame step={3} inModal={inModal} title="Comparando as fotos">
        <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
          <Loader2 className="size-8 animate-spin text-de-brand" aria-hidden="true" />
          <p className="m-0 text-de-ink-muted">Isso costuma levar alguns segundos. Não feche esta página.</p>
        </div>
      </StepFrame>
    );
  }

  if (step === "result" && result) {
    return <VerificationResult result={result} inModal={inModal} />;
  }

  return null;
}

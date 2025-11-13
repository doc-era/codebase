"use client";

import { useState } from "react";
import { CameraCapture } from "./CameraCapture";
import { PhotoPreview } from "./PhotoPreview";
import { VerificationResult } from "./VerificationResult";
import { useSubmitBiometricVerificationMutation } from "@/hooks/api/biometric-verification";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ShieldCheck, CheckCircle2, Loader2, Info } from "lucide-react";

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

  // Container classes based on context (modal vs standalone page)
  const containerClass = inModal
    ? "flex flex-col p-4"
    : "flex min-h-screen items-center justify-center p-4";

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
      <div className={containerClass}>
        <Card className="w-full max-w-md mx-auto">
          <CardHeader>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
              <ShieldCheck className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="text-2xl">Verificação Biométrica</CardTitle>
            <CardDescription>
              Para confirmar sua identidade, vamos precisar de duas fotos:
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600 mt-0.5" />
                <span className="text-sm">
                  <strong>1.</strong> Uma foto do seu documento de identificação
                </span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600 mt-0.5" />
                <span className="text-sm">
                  <strong>2.</strong> Uma selfie sua
                </span>
              </li>
            </ul>

            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                <strong>Dica:</strong> Certifique-se de que as fotos estejam
                nítidas e bem iluminadas para melhor resultado.
              </AlertDescription>
            </Alert>

            <Button
              onClick={() => setStep("document")}
              className="w-full"
              size="lg"
            >
              Começar Verificação
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (step === "document") {
    return (
      <CameraCapture
        title="Foto do Documento"
        description="Tire uma foto clara do seu documento de identificação (RG, CNH, etc.)"
        onCapture={handleDocumentCapture}
        onCancel={() => setStep("welcome")}
        inModal={inModal}
      />
    );
  }

  if (step === "selfie") {
    return (
      <CameraCapture
        title="Selfie"
        description="Tire uma selfie sua, certificando-se de que seu rosto está visível e bem iluminado"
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
      <div className={containerClass}>
        <Card className="w-full max-w-md mx-auto">
          <CardContent className="flex flex-col items-center text-center pt-6">
            <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
            <CardTitle className="text-xl mb-2">
              Processando Verificação
            </CardTitle>
            <CardDescription>
              Aguarde enquanto comparamos as fotos...
            </CardDescription>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (step === "result" && result) {
    return <VerificationResult result={result} inModal={inModal} />;
  }

  return null;
}

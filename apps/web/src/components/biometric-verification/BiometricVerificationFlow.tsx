"use client";

import { useState } from "react";
import { CameraCapture } from "./CameraCapture";
import { PhotoPreview } from "./PhotoPreview";
import { VerificationResult } from "./VerificationResult";
import { useSubmitBiometricVerificationMutation } from "@/hooks/api/biometric-verification";
import { toast } from "sonner";

type Step =
  | "welcome"
  | "document"
  | "selfie"
  | "preview"
  | "processing"
  | "result";

interface BiometricVerificationFlowProps {
  token: string;
}

export function BiometricVerificationFlow({
  token,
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
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-md rounded-lg bg-white p-8 shadow-xl">
          <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-indigo-100">
            <svg
              className="h-8 w-8 text-indigo-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
              />
            </svg>
          </div>
          <h1 className="mb-4 text-3xl font-bold text-gray-900">
            Verificação Biométrica
          </h1>
          <p className="mb-6 text-gray-600">
            Para confirmar sua identidade, vamos precisar de duas fotos:
          </p>
          <ul className="mb-8 space-y-3">
            <li className="flex items-start">
              <svg
                className="mr-3 mt-0.5 h-5 w-5 flex-shrink-0 text-green-500"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="text-gray-700">
                <strong>1.</strong> Uma foto do seu documento de identificação
              </span>
            </li>
            <li className="flex items-start">
              <svg
                className="mr-3 mt-0.5 h-5 w-5 flex-shrink-0 text-green-500"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="text-gray-700">
                <strong>2.</strong> Uma selfie sua
              </span>
            </li>
          </ul>
          <div className="rounded-lg bg-blue-50 p-4">
            <p className="text-sm text-blue-800">
              <strong>Dica:</strong> Certifique-se de que as fotos estejam
              nítidas e bem iluminadas para melhor resultado.
            </p>
          </div>
          <button
            onClick={() => setStep("document")}
            className="mt-6 w-full rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white shadow-md transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            Começar Verificação
          </button>
        </div>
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
      />
    );
  }

  if (step === "processing") {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-md rounded-lg bg-white p-8 text-center shadow-xl">
          <div className="mx-auto mb-6 h-16 w-16 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"></div>
          <h2 className="mb-2 text-2xl font-bold text-gray-900">
            Processando Verificação
          </h2>
          <p className="text-gray-600">
            Aguarde enquanto comparamos as fotos...
          </p>
        </div>
      </div>
    );
  }

  if (step === "result" && result) {
    return <VerificationResult result={result} />;
  }

  return null;
}

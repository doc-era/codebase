"use client";

import { use, useState } from "react";
import { useSignatureInfo } from "@/hooks/api/signatures/external/use-signature-info.query";
import { useRequestSigningCode } from "@/hooks/api/signatures/external/use-request-signing-code.mutation";
import { useVerifySigningCode } from "@/hooks/api/signatures/external/use-verify-signing-code.mutation";
import { useExecuteSignature } from "@/hooks/api/signatures/external/use-execute-signature.mutation";
import { cleanCPF, validateCPF } from "@/lib/validation/cpfValidation";
import { toast } from "sonner";
import {
  SignatureHeader,
  SignatureLoadingState,
  SignatureInfoStep,
  SignatureVerifyCodeStep,
  SignatureViewDocumentStep,
  SignatureSuccessStep,
} from "@/components/external-signature";

type FlowStep =
  | "loading"
  | "info"
  | "request-code"
  | "verify-code"
  | "view-document"
  | "execute-signature"
  | "success";

interface Props {
  params: Promise<{ token: string }>;
}

export default function SignaturePage({ params }: Props) {
  const { token } = use(params);
  const [step, setStep] = useState<FlowStep>("loading");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [cpf, setCpf] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");

  const {
    data: signatureInfo,
    isLoading: isLoadingInfo,
    error: infoError,
  } = useSignatureInfo({
    token,
    enabled: step === "loading",
  });

  const requestCodeMutation = useRequestSigningCode({
    onSuccess: () => {
      setStep("verify-code");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message ||
          "Erro ao solicitar código. Tente novamente."
      );
    },
  });

  const verifyCodeMutation = useVerifySigningCode({
    onSuccess: (data) => {
      setSessionToken(data.sessionToken);
      setDocumentUrl(data.documentUrl);
      setStep("view-document");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message ||
          "Código inválido ou expirado. Tente novamente."
      );
    },
  });

  const executeSignatureMutation = useExecuteSignature({
    onSuccess: () => {
      setStep("success");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message ||
          "Erro ao executar assinatura. Tente novamente."
      );
    },
  });

  // Auto-transition to info step when data loads
  if (step === "loading" && signatureInfo && !isLoadingInfo) {
    if (signatureInfo.status === "signed") {
      toast.error("Este documento já foi assinado.");
    } else if (signatureInfo.status === "declined") {
      toast.error("A assinatura deste documento foi recusada.");
    } else {
      setStep("info");
    }
  }

  if (step === "loading" && infoError && !isLoadingInfo) {
    toast.error("Token inválido ou expirado.");
  }

  const handleRequestCode = async () => {
    if (!email) return;
    requestCodeMutation.mutate({ token, email });
  };

  const handleVerifyCode = async () => {
    if (code.length !== 6) return;
    verifyCodeMutation.mutate({ token, code });
  };

  const handleExecuteSignature = async () => {
    if (!validateCPF(cpf)) {
      return;
    }
    executeSignatureMutation.mutate({
      token,
      sessionToken,
      cpf: cleanCPF(cpf),
    });
  };

  const handleBackToInfo = () => {
    setStep("info");
    setCode("");
  };

  const handleResendCode = () => {
    setStep("info");
    setCode("");
  };

  if (step === "loading" || isLoadingInfo) {
    return <SignatureLoadingState />;
  }

  return (
    <div className="min-h-screen bg-background">
      <SignatureHeader />

      <main
        className={`container mx-auto px-4 py-6 sm:py-8 ${
          step === "view-document" ? "max-w-7xl" : "max-w-2xl"
        }`}
      >
        {step === "info" && signatureInfo && (
          <SignatureInfoStep
            signatureInfo={signatureInfo}
            email={email}
            setEmail={setEmail}
            onRequestCode={handleRequestCode}
            isLoading={requestCodeMutation.isPending}
          />
        )}

        {step === "verify-code" && (
          <SignatureVerifyCodeStep
            email={email}
            code={code}
            setCode={setCode}
            onVerifyCode={handleVerifyCode}
            onBack={handleBackToInfo}
            onResendCode={handleResendCode}
            isLoading={verifyCodeMutation.isPending}
          />
        )}

        {step === "view-document" && signatureInfo && (
          <SignatureViewDocumentStep
            documentUrl={documentUrl}
            token={token}
            organizationId={signatureInfo.organizationId}
            cpf={cpf}
            setCpf={setCpf}
            onExecuteSignature={handleExecuteSignature}
            isLoading={executeSignatureMutation.isPending}
          />
        )}

        {step === "success" && <SignatureSuccessStep />}
      </main>
    </div>
  );
}

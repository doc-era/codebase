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
  SignatureConfigureStep,
  SignatureViewDocumentStep,
  SignatureSuccessStep,
} from "@/components/external-signature";
import { useCreateExternalSignatureImageMutation } from "@/hooks/api/signatures/external/use-create-external-signature-image.mutation";

type FlowStep =
  | "loading"
  | "info"
  | "request-code"
  | "verify-code"
  | "configure-signature"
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
  const [signatureImageId, setSignatureImageId] = useState<string | null>(null);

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
      setStep("configure-signature");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message ||
          "Código inválido ou expirado. Tente novamente."
      );
    },
  });

  const createSignatureMutation = useCreateExternalSignatureImageMutation();

  const handleCreateTextSignature = async (data: {
    name: string;
    font: string;
  }) => {
    const result = await createSignatureMutation.mutateAsync({
      token,
      sessionToken,
      type: "text",
      textData: data,
    });
    setSignatureImageId(result.id);
  };

  const handleCreateUploadSignature = async (file: File) => {
    const result = await createSignatureMutation.mutateAsync({
      token,
      sessionToken,
      type: "upload",
      imageFile: file,
    });
    setSignatureImageId(result.id);
  };

  const handleCreateDrawSignature = async (drawData: string) => {
    const result = await createSignatureMutation.mutateAsync({
      token,
      sessionToken,
      type: "draw",
      drawData,
    });
    setSignatureImageId(result.id);
    handleConfirmSignature();
  };

  const handleConfirmSignature = () => {
    setStep("view-document");
  };

  const handleBackToConfigure = () => {
    setStep("configure-signature");
  };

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
      signatureImageId: signatureImageId || undefined,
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

        {step === "configure-signature" && (
          <SignatureConfigureStep
            onCreateText={handleCreateTextSignature}
            onCreateUpload={handleCreateUploadSignature}
            onCreateDraw={handleCreateDrawSignature}
            onConfirm={handleConfirmSignature}
            onBack={handleBackToInfo}
            isCreating={createSignatureMutation.isPending}
            signatureImageId={signatureImageId}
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
            onEditSignature={handleBackToConfigure}
            isLoading={executeSignatureMutation.isPending}
            signatureImageId={signatureImageId}
          />
        )}

        {step === "success" && <SignatureSuccessStep />}
      </main>
    </div>
  );
}

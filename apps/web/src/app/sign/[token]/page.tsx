"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useUpdateSignerLanguageMutation } from "@/hooks/api/signatures/external/use-update-signer-language.mutation";
import { PublicLanguageSwitcher } from "@/components/i18n/PublicLanguageSwitcher";
import { LOCALE_COOKIE, setLocaleCookie } from "@/i18n/locale-cookie";
import { CheckCircle2, XCircle } from "lucide-react";
import { PublicCard, PublicShell } from "@/components/public/PublicShell";
import { useSignatureInfo } from "@/hooks/api/signatures/external/use-signature-info.query";
import { useRequestSigningCode } from "@/hooks/api/signatures/external/use-request-signing-code.mutation";
import { useVerifySigningCode } from "@/hooks/api/signatures/external/use-verify-signing-code.mutation";
import { useExecuteSignature } from "@/hooks/api/signatures/external/use-execute-signature.mutation";
import { cleanCPF, validateCPF } from "@/lib/validation/cpfValidation";
import { toast } from "sonner";
import {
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
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [step, setStep] = useState<FlowStep>("loading");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [cpf, setCpf] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");
  const [signatureImageId, setSignatureImageId] = useState<string | null>(null);

  const {
    data: signatureInfo,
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
        error.response?.data?.message || t("signing.errors.requestCode")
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
        error.response?.data?.message || t("signing.errors.verifyCode")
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
        error.response?.data?.message || t("signing.errors.execute")
      );
    },
  });

  // Move on once the link is checked (an effect, not during render).
  const linkState: "checking" | "invalid" | "signed" | "declined" | "ok" =
    infoError ? "invalid" : !signatureInfo ? "checking" : signatureInfo.status === "signed" ? "signed" : signatureInfo.status === "declined" ? "declined" : "ok";
  useEffect(() => {
    if (step === "loading" && linkState === "ok") setStep("info");
  }, [step, linkState]);

  // First visit without a language choice: follow the signer's language once.
  const signerLanguage = signatureInfo?.language;
  useEffect(() => {
    if (!signerLanguage || signerLanguage === locale) return;
    if (document.cookie.split("; ").some((c) => c.startsWith(`${LOCALE_COOKIE}=`))) return;
    setLocaleCookie(signerLanguage);
    router.refresh();
  }, [signerLanguage, locale, router]);

  const updateLanguageMutation = useUpdateSignerLanguageMutation({
    token,
    onError: () => toast.error(t("signing.language.saveError")),
  });
  const languageSwitcher = (
    <PublicLanguageSwitcher
      onChange={(next) => updateLanguageMutation.mutate({ language: next })}
    />
  );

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

  if (step === "loading") {
    return (
      <PublicShell label={t("signing.shell.label")} actions={languageSwitcher}>
        {linkState === "invalid" ? (
          <PublicCard
            tone="danger"
            icon={<XCircle strokeWidth={1.75} />}
            title={t("signing.link.invalid.title")}
            description={t("signing.link.invalid.description")}
          />
        ) : linkState === "signed" ? (
          <PublicCard
            tone="success"
            icon={<CheckCircle2 strokeWidth={1.75} />}
            title={t("signing.link.signed.title")}
            description={
              signatureInfo?.documentName
                ? t("signing.link.signed.description", { documentName: signatureInfo.documentName })
                : t("signing.link.signed.descriptionNoName")
            }
          />
        ) : linkState === "declined" ? (
          <PublicCard
            icon={<XCircle strokeWidth={1.75} />}
            title={t("signing.link.declined.title")}
            description={t("signing.link.declined.description")}
          />
        ) : (
          <SignatureLoadingState message={t("signing.link.checking")} />
        )}
      </PublicShell>
    );
  }

  return (
    <PublicShell label={t("signing.shell.label")} actions={languageSwitcher} width={step === "view-document" ? "full" : "narrow"}>
      <>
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
      </>
    </PublicShell>
  );
}

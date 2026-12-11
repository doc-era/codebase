import { useState } from "react";
import { useTranslations } from "next-intl";
import { DocumentViewer } from "../document/DocumentViewer";
import { SignatureConfirmForm } from "../document/SignatureConfirmForm";
import { BiometricVerificationModal } from "@/components/biometric-verification";
import { useSignerStatusQuery } from "@/hooks/api/signatures/external/use-signer-status.query";
import { useUpdateSignerBiometricVerificationMutation } from "@/hooks/api/signatures/external/use-update-signer-biometric-verification.mutation";
import { Button, InlineError } from "@/components/de";
import { Check, Pencil, ScanFace } from "lucide-react";
import { toast } from "sonner";

interface SignatureViewDocumentStepProps {
  documentUrl: string;
  token: string;
  organizationId: string;
  cpf: string;
  setCpf: (cpf: string) => void;
  onExecuteSignature: () => void;
  onEditSignature?: () => void;
  isLoading: boolean;
  signatureImageId?: string | null;
}

export function SignatureViewDocumentStep({
  documentUrl,
  token,
  cpf,
  setCpf,
  onExecuteSignature,
  onEditSignature,
  isLoading,
  signatureImageId,
}: SignatureViewDocumentStepProps) {
  const t = useTranslations();
  const [showBiometricModal, setShowBiometricModal] = useState(false);

  const {
    data: signerStatus,
    isLoading: isLoadingSigner,
    isError: signerStatusFailed,
    refetch: retrySignerStatus,
    isRefetching: isRetryingSigner,
  } = useSignerStatusQuery({
      token,
      enabled: !!token,
    });

  const updateBiometricMutation =
    useUpdateSignerBiometricVerificationMutation({
      token,
      onSuccess: () => {
        toast.success(t("signing.toast.identityValidated"));
        setShowBiometricModal(false);
      },
      onError: (error) => {
        toast.error(
          error.response?.data?.message || t("signing.errors.biometricUpdate")
        );
      },
    });

  const needsBiometricVerification =
    !isLoadingSigner && signerStatus && !signerStatus.biometricVerificationId;

  const hasSignature = !!signatureImageId;

  const handleBiometricSuccess = async (verificationId: string) => {
    try {
      await updateBiometricMutation.mutateAsync({
        biometricVerificationId: verificationId,
      });
    } catch (error) {
      console.error("Failed to update signer biometric verification:", error);
    }
  };

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <DocumentViewer documentUrl={documentUrl} />
        {signerStatusFailed && !signerStatus ? (
          // Without the status we can't tell whether identity check is needed.
          <InlineError className="lg:self-start" onRetry={retrySignerStatus} retrying={isRetryingSigner}>
            {t("signing.errors.signerStatus")}
          </InlineError>
        ) : needsBiometricVerification ? (
          <section className="flex flex-col gap-4 rounded-de-lg border border-de-border bg-de-surface p-5 lg:self-start">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-de-md bg-de-brand-soft text-de-brand-ink" aria-hidden="true">
                <ScanFace className="size-[18px]" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="m-0 font-de-display text-base leading-6 font-semibold">{t("signing.identity.title")}</h2>
                <p className="m-0 text-[13px] text-de-ink-muted">
                  {t("signing.identity.description")}
                </p>
              </div>
            </div>
            <Button variant="primary" size="lg" className="w-full" onClick={() => setShowBiometricModal(true)} disabled={isLoadingSigner}>
              {t("signing.identity.start")}
            </Button>
          </section>
        ) : (
          <div className="flex flex-col gap-4 lg:self-start">
            {hasSignature && onEditSignature && (
              <div className="flex items-center justify-between gap-3 rounded-de-lg border border-de-border bg-de-surface px-5 py-3.5">
                <span className="inline-flex items-center gap-2 text-[13px]">
                  <Check className="size-4 text-de-success" aria-hidden="true" />
                  {t("signing.signatureReady.label")}
                </span>
                <Button variant="ghost" size="sm" onClick={onEditSignature}>
                  <Pencil strokeWidth={1.75} aria-hidden="true" />
                  {t("signing.signatureReady.change")}
                </Button>
              </div>
            )}
            <SignatureConfirmForm
              cpf={cpf}
              setCpf={setCpf}
              onExecuteSignature={onExecuteSignature}
              isLoading={isLoading || isLoadingSigner}
            />
          </div>
        )}
      </div>
      <BiometricVerificationModal
        open={showBiometricModal}
        onOpenChange={setShowBiometricModal}
        onSuccess={handleBiometricSuccess}
        signerToken={token}
      />
    </>
  );
}

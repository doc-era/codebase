import { useState } from "react";
import { DocumentViewer } from "../document/DocumentViewer";
import { SignatureConfirmForm } from "../document/SignatureConfirmForm";
import { BiometricVerificationModal } from "@/components/biometric-verification";
import { useSignerStatusQuery } from "@/hooks/api/signatures/external/use-signer-status.query";
import { useUpdateSignerBiometricVerificationMutation } from "@/hooks/api/signatures/external/use-update-signer-biometric-verification.mutation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { User } from "lucide-react";
import { toast } from "sonner";

interface SignatureViewDocumentStepProps {
  documentUrl: string;
  token: string;
  organizationId: string;
  cpf: string;
  setCpf: (cpf: string) => void;
  onExecuteSignature: () => void;
  isLoading: boolean;
}

export function SignatureViewDocumentStep({
  documentUrl,
  token,
  organizationId,
  cpf,
  setCpf,
  onExecuteSignature,
  isLoading,
}: SignatureViewDocumentStepProps) {
  const [showBiometricModal, setShowBiometricModal] = useState(false);

  const { data: signerStatus, isLoading: isLoadingSigner } =
    useSignerStatusQuery({
      token,
      enabled: !!token,
    });

  const updateBiometricMutation =
    useUpdateSignerBiometricVerificationMutation({
      token,
      onSuccess: () => {
        toast.success("Identidade validada com sucesso!");
        setShowBiometricModal(false);
      },
      onError: (error) => {
        toast.error(
          error.response?.data?.message ||
            "Erro ao atualizar verificação biométrica"
        );
      },
    });

  const needsBiometricVerification =
    !isLoadingSigner && signerStatus && !signerStatus.biometricVerificationId;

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
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <DocumentViewer documentUrl={documentUrl} />

        {needsBiometricVerification ? (
          <Card>
            <CardHeader>
              <CardTitle>Validação de Identidade</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Para assinar este documento, é necessário validar sua identidade
                através de verificação biométrica.
              </p>
              <Button
                onClick={() => setShowBiometricModal(true)}
                className="w-full"
                disabled={isLoadingSigner}
              >
                <User className="h-4 w-4 mr-2" />
                Validar Identidade
              </Button>
            </CardContent>
          </Card>
        ) : (
          <SignatureConfirmForm
            cpf={cpf}
            setCpf={setCpf}
            onExecuteSignature={onExecuteSignature}
            isLoading={isLoading || isLoadingSigner}
          />
        )}
      </div>

      <BiometricVerificationModal
        open={showBiometricModal}
        onOpenChange={setShowBiometricModal}
        onSuccess={handleBiometricSuccess}
        organizationId={organizationId}
      />
    </>
  );
}

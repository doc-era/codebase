"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, QrCode, CheckCircle2, XCircle } from "lucide-react";
import {
  useGenerateVerificationTokenMutation,
  useVerificationStatusQuery,
} from "@/hooks/api/biometric-verification";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import { BiometricVerificationFlow } from "./BiometricVerificationFlow";
import { InlineError } from "@/components/de";

interface BiometricVerificationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (verificationId: string) => void;
  /** Bind the verification to this organization's member (the signed-in user). */
  organizationId?: string;
  /** Bind the verification to the external signer with this signing token. */
  signerToken?: string;
}

export function BiometricVerificationModal({
  open,
  onOpenChange,
  onSuccess,
  organizationId,
  signerToken,
}: BiometricVerificationModalProps) {
  const [token, setToken] = useState<string | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [hasCompleted, setHasCompleted] = useState(false);
  const isMobile = useIsMobile();

  const generateTokenMutation = useGenerateVerificationTokenMutation();

  // Only start polling when we have a token and on desktop (mobile uses embedded flow)
  const statusQuery = useVerificationStatusQuery(
    token || "",
    !!token && open && !hasCompleted && !isMobile
  );

  // Generate token when modal opens
  useEffect(() => {
    if (open && !token) {
      handleGenerateToken();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Reset state when modal closes
  useEffect(() => {
    if (!open) {
      setToken(null);
      setQrCodeDataUrl(null);
      setHasCompleted(false);
    }
  }, [open]);

  // Handle verification status changes
  useEffect(() => {
    if (!statusQuery.data || hasCompleted) return;

    const { status, isMatch, id } = statusQuery.data;

    if (status === "completed" && isMatch) {
      setHasCompleted(true);
      toast.success("Verificação biométrica aprovada!");
      onSuccess(id);
    } else if (status === "failed") {
      setHasCompleted(true);
      toast.error("Verificação biométrica falhou. Tente novamente.");
    } else if (status === "expired") {
      setHasCompleted(true);
      toast.error("Token de verificação expirou. Gere um novo QR code.");
    }
  }, [statusQuery.data, hasCompleted, onSuccess]);

  const handleGenerateToken = async () => {
    try {
      if (!signerToken && !organizationId) {
        throw new Error("signerToken or organizationId is required");
      }
      const data = await generateTokenMutation.mutateAsync(
        signerToken
          ? { signerToken, context: "signer-verification" }
          : { organizationId: organizationId!, context: "member-verification" }
      );

      setToken(data.token);
      setQrCodeDataUrl(data.qrCodeDataUrl);
    } catch (error) {
      toast.error("Erro ao gerar QR code. Tente novamente.");
      console.error("Error generating token:", error);
    }
  };

  const handleTryAgain = () => {
    setToken(null);
    setQrCodeDataUrl(null);
    setHasCompleted(false);
    handleGenerateToken();
  };

  const handleMobileBiometricComplete = (verificationId: string) => {
    setHasCompleted(true);
    onSuccess(verificationId);
  };

  const renderContent = () => {
    // Mobile flow: Show BiometricVerificationFlow directly
    if (isMobile && token && !hasCompleted) {
      return (
        <BiometricVerificationFlow
          token={token}
          onComplete={handleMobileBiometricComplete}
          inModal={true}
        />
      );
    }
    // QR code generation failed: offer a retry instead of an endless spinner
    if (generateTokenMutation.isError && !qrCodeDataUrl && !generateTokenMutation.isPending) {
      return (
        <div className="py-4">
          <InlineError onRetry={handleTryAgain}>Não foi possível gerar o QR Code.</InlineError>
        </div>
      );
    }

    // Loading state - generating QR code
    if (generateTokenMutation.isPending || (!qrCodeDataUrl && !hasCompleted)) {
      return (
        <div className="flex flex-col items-center justify-center space-y-4 py-8">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Gerando QR Code...</p>
        </div>
      );
    }

    // Success state
    if (
      hasCompleted &&
      statusQuery.data?.status === "completed" &&
      statusQuery.data?.isMatch
    ) {
      return (
        <div className="flex flex-col items-center justify-center space-y-4 py-8">
          <CheckCircle2 className="h-16 w-16 text-de-success" />
          <h3 className="text-lg font-semibold text-de-success">
            Verificação Aprovada!
          </h3>
          <p className="text-center text-sm text-muted-foreground">
            Sua identidade foi confirmada com sucesso.
          </p>
        </div>
      );
    }

    // Failed state
    if (
      hasCompleted &&
      (statusQuery.data?.status === "failed" ||
        statusQuery.data?.status === "expired")
    ) {
      return (
        <div className="flex flex-col items-center justify-center space-y-4 py-8">
          <XCircle className="h-16 w-16 text-de-danger" />
          <h3 className="text-lg font-semibold text-de-danger">
            {statusQuery.data?.status === "expired"
              ? "QR Code Expirado"
              : "Verificação Falhou"}
          </h3>
          <p className="text-center text-sm text-muted-foreground">
            {statusQuery.data?.status === "expired"
              ? "O QR code expirou. Por favor, gere um novo."
              : "Não foi possível confirmar sua identidade. Tente novamente."}
          </p>
          <Button onClick={handleTryAgain} className="mt-4">
            Tentar Novamente
          </Button>
        </div>
      );
    }

    // QR Code display state (pending verification)
    if (qrCodeDataUrl && token) {
      return (
        <div className="flex flex-col items-center space-y-6 py-4">
          <div className="flex items-center justify-center rounded-lg bg-white p-4 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrCodeDataUrl}
              alt="QR Code para verificação biométrica"
              className="h-64 w-64"
            />
          </div>
          <div className="text-center space-y-2">
            <p className="text-sm font-medium">
              Escaneie o QR Code com seu celular
            </p>
            <p className="text-xs text-muted-foreground">
              Você será redirecionado para capturar suas fotos
            </p>
          </div>
          {statusQuery.isError && (
            <InlineError
              className="w-full"
              onRetry={() => statusQuery.refetch()}
              retrying={statusQuery.isRefetching}
            >
              Não foi possível consultar o status da verificação.
            </InlineError>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={
          isMobile
            ? "w-full h-full max-w-full max-h-full p-0 rounded-none overflow-y-auto"
            : "sm:max-w-md"
        }
      >
        {!isMobile && (
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <QrCode className="h-5 w-5" />
              <span>Validação Biométrica</span>
            </DialogTitle>
            <DialogDescription>
              Complete a verificação biométrica para confirmar sua identidade
            </DialogDescription>
          </DialogHeader>
        )}
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}

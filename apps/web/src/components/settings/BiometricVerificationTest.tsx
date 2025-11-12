"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, QrCode, AlertCircle, Copy, Check } from "lucide-react";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useGenerateVerificationTokenMutation } from "@/hooks/api/biometric-verification";
import { toast } from "sonner";

export function BiometricVerificationTest() {
  const { currentOrganization } = useOrganization();
  const [qrCodeData, setQrCodeData] = useState<{
    qrCodeDataUrl: string;
    token: string;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const generateTokenMutation = useGenerateVerificationTokenMutation();

  const generateQRCode = async () => {
    setQrCodeData(null);

    try {
      const data = await generateTokenMutation.mutateAsync({
        organizationId: currentOrganization?.id,
        context: "test_verification",
      });
      setQrCodeData(data);
      toast.success("QR code gerado com sucesso!");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro desconhecido ao gerar QR code"
      );
    }
  };

  const getVerificationUrl = () => {
    if (!qrCodeData?.token) return "";
    const frontendUrl =
      process.env.NEXT_PUBLIC_FRONTEND_URL || window.location.origin;
    return `https://localhost:3000/biometric-verification/${qrCodeData.token}`;
  };

  const copyToClipboard = async () => {
    const url = getVerificationUrl();
    if (url) {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatExpirationDate = (isoDate: string) => {
    const date = new Date(isoDate);
    return date.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <QrCode className="h-5 w-5" />
          Testar Verificação Biométrica
        </CardTitle>
        <CardDescription>
          Gere um QR code para testar o fluxo de verificação biométrica com foto
          de documento e selfie
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {generateTokenMutation.isError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {generateTokenMutation.error?.message ||
                "Erro ao gerar QR code. Tente novamente."}
            </AlertDescription>
          </Alert>
        )}

        {!qrCodeData ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Clique no botão abaixo para gerar um QR code de teste. O QR code
              expira em 24 horas e só pode ser usado uma vez.
            </p>
            <Button
              onClick={generateQRCode}
              disabled={generateTokenMutation.isPending}
            >
              {generateTokenMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Gerando...
                </>
              ) : (
                <>
                  <QrCode className="mr-2 h-4 w-4" />
                  Gerar QR Code de Teste
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <Alert>
              <AlertDescription className="text-sm">
                QR code gerado com sucesso! Escaneie com seu celular ou abra o
                link diretamente.
              </AlertDescription>
            </Alert>

            {/* QR Code Image */}
            <div className="flex justify-center">
              <div className="rounded-lg border-4 border-gray-200 p-4 bg-white">
                <img
                  src={qrCodeData.qrCodeDataUrl}
                  alt="QR Code de Verificação Biométrica"
                  className="w-64 h-64"
                />
              </div>
            </div>

            {/* Verification URL */}
            <div className="space-y-2">
              <label className="text-sm font-medium">URL de Verificação</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={getVerificationUrl()}
                  readOnly
                  className="flex-1 px-3 py-2 text-sm border rounded-md bg-muted"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={copyToClipboard}
                  className="flex-shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 mr-2" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-2" />
                      Copiar
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Expiration Info */}
            <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
              <p>
                <strong>Expira em:</strong>{" "}
                {formatExpirationDate(qrCodeData.expiresAt)}
              </p>
              <p className="mt-1 text-xs">
                Este token só pode ser usado uma vez. Após a verificação, será
                necessário gerar um novo QR code.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setQrCodeData(null)}
                className="flex-1"
              >
                Fechar
              </Button>
              <Button onClick={generateQRCode} className="flex-1">
                Gerar Novo QR Code
              </Button>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="rounded-lg border bg-muted/50 p-4 space-y-2">
          <p className="text-sm font-medium">Como testar:</p>
          <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
            <li>Gere o QR code acima</li>
            <li>Escaneie com seu celular ou abra o link</li>
            <li>Tire uma foto do seu documento (RG, CNH, etc.)</li>
            <li>Tire uma selfie</li>
            <li>Aguarde o resultado da comparação facial</li>
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}

"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CodeInput } from "@/components/ui/CodeInput";
import {
  FileText,
  Shield,
  Loader2,
  Download,
  CheckCircle2,
  Mail,
} from "lucide-react";
import Image from "next/image";
import { useDownloadInfo } from "@/hooks/api/signatures/external/use-download-info.query";
import { useRequestDownloadCode } from "@/hooks/api/signatures/external/use-request-download-code.mutation";
import { useVerifyDownloadCode } from "@/hooks/api/signatures/external/use-verify-download-code.mutation";
import { useGenerateDownloadUrl } from "@/hooks/api/signatures/external/use-generate-download-url.mutation";
import { toast } from "sonner";

type Step = "info" | "verify-code" | "downloading" | "success";

export default function DownloadPage() {
  const params = useParams();
  const token = params.token as string;

  const [step, setStep] = useState<Step>("info");
  const [code, setCode] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [fileName, setFileName] = useState("");

  const { data: downloadInfo, isLoading, error } = useDownloadInfo(token);

  const requestCodeMutation = useRequestDownloadCode({
    onSuccess: () => {
      setStep("verify-code");
    },
  });

  const verifyCodeMutation = useVerifyDownloadCode({
    onSuccess: (data) => {
      setSessionToken(data.sessionToken);
      setStep("downloading");
    },
  });

  const generateUrlMutation = useGenerateDownloadUrl({
    onSuccess: (data) => {
      setDownloadUrl(data.downloadUrl);
      setFileName(data.fileName);

      // Automatically trigger download
      const link = document.createElement("a");
      link.href = data.downloadUrl;
      link.download = data.fileName;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setStep("success");
    },
  });

  // Auto-generate download URL when sessionToken is available
  useEffect(() => {
    if (sessionToken && step === "downloading") {
      generateUrlMutation.mutate({ sessionToken });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionToken, step]);

  const handleRequestCode = () => {
    if (!downloadInfo?.signerEmail) return;
    requestCodeMutation.mutate({ token, email: downloadInfo.signerEmail });
  };

  const handleVerifyCode = () => {
    if (code.length !== 6) {
      toast.error("Por favor, insira o código completo de 6 dígitos");
      return;
    }
    verifyCodeMutation.mutate({ token, code });
  };

  const handleDownloadAgain = () => {
    if (downloadUrl) {
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = fileName;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Carregando informações...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-50 border-b bg-card">
          <div className="container mx-auto px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <Image
                src="/logo/base/icon/base_icon_transparent_background.png"
                alt="Doc Era"
                width={36}
                height={36}
                sizes="36px"
                className="h-9 w-9"
              />
              <div>
                <h1 className="text-lg font-semibold">Doc Era</h1>
                <p className="text-xs text-muted-foreground">Download Seguro</p>
              </div>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-4 py-6 sm:py-8 max-w-2xl">
          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-lg bg-destructive/10 shrink-0">
                  <FileText className="h-5 w-5 sm:h-6 sm:w-6 text-destructive" />
                </div>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg sm:text-xl">
                    Link Inválido
                  </CardTitle>
                  <CardDescription className="text-sm">
                    Não foi possível acessar o documento
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Alert className="bg-destructive/10 border-destructive/20">
                <AlertDescription className="text-destructive text-sm">
                  O link de download é inválido. Entre em contato com quem
                  enviou o documento para obter um novo link.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-card">
        <div className="container mx-auto px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Image
                src="/logo/base/icon/base_icon_transparent_background.png"
                alt="Doc Era"
                width={36}
                height={36}
                sizes="36px"
                className="h-9 w-9"
              />
              <div className="hidden sm:block">
                <h1 className="text-lg font-semibold">Doc Era</h1>
                <p className="text-xs text-muted-foreground">Download Seguro</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Shield className="h-4 w-4" />
              <span className="hidden sm:inline">Ambiente Seguro</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6 sm:py-8 max-w-2xl">
        {/* Document Info Step */}
        {step === "info" && (
          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-lg bg-primary/10 shrink-0">
                  <FileText className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg sm:text-xl">
                    Documento Pronto
                  </CardTitle>
                  <CardDescription className="text-sm">
                    Seu documento assinado está disponível para download
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 sm:space-y-4">
              <div className="rounded-lg border bg-muted/50 p-3 sm:p-4">
                <div className="flex items-start gap-2 sm:gap-3">
                  <FileText className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm sm:text-base break-words">
                      {downloadInfo?.documentName}
                    </p>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                      {downloadInfo?.organizationName}
                    </p>
                  </div>
                </div>
              </div>

              <Alert className="bg-blue-50 border-blue-200">
                <Shield className="h-4 w-4 text-blue-600 shrink-0" />
                <AlertDescription className="text-blue-900 text-xs sm:text-sm">
                  <strong>Processo Seguro:</strong> Para garantir sua segurança,
                  enviaremos um código de acesso para seu email.
                </AlertDescription>
              </Alert>

              <div className="rounded-lg border bg-muted/50 p-3 sm:p-4">
                <p className="text-xs sm:text-sm text-muted-foreground mb-1">
                  Email do destinatário:
                </p>
                <p className="font-medium text-sm sm:text-base break-all">
                  {downloadInfo?.signerEmail}
                </p>
              </div>

              <Button
                onClick={handleRequestCode}
                className="w-full"
                size="lg"
                disabled={requestCodeMutation.isPending}
              >
                {requestCodeMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    <span className="text-sm sm:text-base">
                      Enviando código...
                    </span>
                  </>
                ) : (
                  <>
                    <Mail className="mr-2 h-4 w-4" />
                    <span className="text-sm sm:text-base">
                      Solicitar Código de Acesso
                    </span>
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Verify Code Step */}
        {step === "verify-code" && (
          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-lg bg-primary/10 shrink-0">
                  <Shield className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg sm:text-xl">
                    Verificação de Segurança
                  </CardTitle>
                  <CardDescription className="text-sm break-all">
                    Digite o código enviado para{" "}
                    <strong>{downloadInfo?.signerEmail}</strong>
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 sm:space-y-4">
              <div className="space-y-2">
                <Label className="text-sm sm:text-base">
                  Código de Acesso (6 dígitos)
                </Label>
                <CodeInput
                  length={6}
                  value={code}
                  onChange={setCode}
                  disabled={verifyCodeMutation.isPending}
                />
              </div>

              <Alert className="bg-yellow-50 border-yellow-200">
                <AlertDescription className="text-yellow-900 text-xs sm:text-sm">
                  <strong>⏰ Código válido por 10 minutos.</strong> Se não
                  recebeu, verifique sua caixa de spam.
                </AlertDescription>
              </Alert>

              <div className="flex flex-col gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setStep("info");
                    setCode("");
                  }}
                  className="w-full order-2 sm:order-1"
                  disabled={verifyCodeMutation.isPending}
                >
                  <span className="text-sm sm:text-base">Voltar</span>
                </Button>
                <Button
                  onClick={handleVerifyCode}
                  className="w-full order-1 sm:order-2"
                  disabled={code.length !== 6 || verifyCodeMutation.isPending}
                >
                  {verifyCodeMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      <span className="text-sm sm:text-base">
                        Verificando...
                      </span>
                    </>
                  ) : (
                    <span className="text-sm sm:text-base">
                      Verificar Código
                    </span>
                  )}
                </Button>
              </div>

              <Button
                variant="link"
                onClick={handleRequestCode}
                className="w-full text-xs sm:text-sm"
                disabled={requestCodeMutation.isPending}
              >
                Não recebeu o código? Solicitar novamente
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Downloading Step */}
        {step === "downloading" && (
          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-lg bg-primary/10 shrink-0">
                  <Download className="h-5 w-5 sm:h-6 sm:w-6 text-primary animate-bounce" />
                </div>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg sm:text-xl">
                    Preparando Download
                  </CardTitle>
                  <CardDescription className="text-sm">
                    Gerando link seguro para download...
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-center py-6 sm:py-8">
                <Loader2 className="h-10 w-10 sm:h-12 sm:w-12 animate-spin text-primary" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Success Step */}
        {step === "success" && (
          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-lg bg-green-100 shrink-0">
                  <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6 text-green-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg sm:text-xl">
                    Download Iniciado!
                  </CardTitle>
                  <CardDescription className="text-sm">
                    Seu documento está sendo baixado
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 sm:space-y-4">
              <Alert className="bg-green-50 border-green-200">
                <AlertDescription className="text-green-900 text-xs sm:text-sm">
                  <strong>✓ Sucesso!</strong> O download do arquivo{" "}
                  <strong className="break-words">{fileName}</strong> deve
                  iniciar automaticamente.
                </AlertDescription>
              </Alert>

              <div className="rounded-lg border bg-muted/50 p-3 sm:p-4">
                <p className="text-xs sm:text-sm text-muted-foreground mb-2">
                  Se o download não iniciar automaticamente:
                </p>
                <Button
                  onClick={handleDownloadAgain}
                  variant="outline"
                  className="w-full"
                >
                  <Download className="mr-2 h-4 w-4" />
                  <span className="text-sm sm:text-base">Baixar Novamente</span>
                </Button>
              </div>

              <Alert>
                <Shield className="h-4 w-4 shrink-0" />
                <AlertDescription className="text-xs sm:text-sm">
                  <strong>Segurança:</strong> Este documento foi assinado
                  digitalmente e possui validade jurídica.
                </AlertDescription>
              </Alert>

              <Button
                variant="outline"
                onClick={() => {
                  setStep("info");
                  setCode("");
                  setSessionToken("");
                }}
                className="w-full"
              >
                <span className="text-sm sm:text-base">
                  Fazer Novo Download
                </span>
              </Button>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

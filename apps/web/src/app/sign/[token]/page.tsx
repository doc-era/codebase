"use client";

import { use, useState } from "react";
import Image from "next/image";
import { Loader2, FileText, Shield, CheckCircle } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CodeInput } from "@/components/ui/CodeInput";
import { useSignatureInfo } from "@/hooks/api/signatures/external/use-signature-info.query";
import { useRequestSigningCode } from "@/hooks/api/signatures/external/use-request-signing-code.mutation";
import { useVerifySigningCode } from "@/hooks/api/signatures/external/use-verify-signing-code.mutation";
import { useExecuteSignature } from "@/hooks/api/signatures/external/use-execute-signature.mutation";
import {
  formatCPF,
  validateCPF,
  cleanCPF,
} from "@/lib/validation/cpfValidation";
import { toast } from "sonner";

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

  if (step === "loading" || isLoadingInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Carregando informações...</p>
        </div>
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
                className="h-9 w-9"
              />
              <div className="hidden sm:block">
                <h1 className="text-lg font-semibold">Doc Era</h1>
                <p className="text-xs text-muted-foreground">
                  Assinatura Segura
                </p>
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
      <main
        className={`container mx-auto px-4 py-6 sm:py-8 ${
          step === "view-document" ? "max-w-7xl" : "max-w-2xl"
        }`}
      >
        {step === "info" && signatureInfo && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <FileText className="h-6 w-6 text-primary" />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-xl">
                    Novo Documento para Assinar
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Você foi convidado a assinar um documento
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="rounded-lg border bg-muted/50 p-4">
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-4">
                    <span className="text-sm text-muted-foreground">
                      Documento:
                    </span>
                    <span className="text-sm font-semibold text-right">
                      {signatureInfo.documentName}
                    </span>
                  </div>
                  <div className="flex justify-between items-start gap-4">
                    <span className="text-sm text-muted-foreground">
                      Organização:
                    </span>
                    <span className="text-sm font-medium text-right">
                      {signatureInfo.organizationName}
                    </span>
                  </div>
                  <div className="flex justify-between items-start gap-4">
                    <span className="text-sm text-muted-foreground">
                      Solicitado por:
                    </span>
                    <span className="text-sm font-medium text-right">
                      {signatureInfo.requesterName}
                    </span>
                  </div>
                  <div className="flex justify-between items-start gap-4">
                    <span className="text-sm text-muted-foreground">
                      Signatário:
                    </span>
                    <span className="text-sm font-medium text-right">
                      {signatureInfo.signerName}
                    </span>
                  </div>
                </div>
              </div>

              {signatureInfo.message && (
                <Alert>
                  <AlertDescription>
                    <strong>Mensagem:</strong> {signatureInfo.message}
                  </AlertDescription>
                </Alert>
              )}

              <Alert className="bg-blue-50 border-blue-200">
                <Shield className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-900">
                  <strong>Processo Seguro:</strong> Para assinar, você receberá
                  um código de acesso por email.
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label htmlFor="email">Confirme seu email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={requestCodeMutation.isPending}
                />
              </div>

              <Button
                onClick={handleRequestCode}
                className="w-full"
                disabled={!email || requestCodeMutation.isPending}
              >
                {requestCodeMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enviando código...
                  </>
                ) : (
                  "Solicitar Código de Acesso"
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        {step === "verify-code" && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <Shield className="h-6 w-6 text-primary" />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-xl">
                    Digite o Código de Acesso
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Um código de 6 dígitos foi enviado para{" "}
                    <strong>{email}</strong>
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Código de 6 dígitos</Label>
                <CodeInput
                  length={6}
                  value={code}
                  onChange={setCode}
                  disabled={verifyCodeMutation.isPending}
                />
              </div>

              <Alert>
                <AlertDescription className="text-sm">
                  O código expira em 1 hora. Não compartilhe este código com
                  ninguém.
                </AlertDescription>
              </Alert>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setStep("info");
                    setCode("");
                  }}
                  className="flex-1"
                  disabled={verifyCodeMutation.isPending}
                >
                  Voltar
                </Button>
                <Button
                  onClick={handleVerifyCode}
                  className="flex-1"
                  disabled={code.length !== 6 || verifyCodeMutation.isPending}
                >
                  {verifyCodeMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verificando...
                    </>
                  ) : (
                    "Verificar Código"
                  )}
                </Button>
              </div>

              <Button
                variant="link"
                onClick={() => {
                  setStep("info");
                  setCode("");
                }}
                className="w-full"
                disabled={verifyCodeMutation.isPending}
              >
                Reenviar código
              </Button>
            </CardContent>
          </Card>
        )}

        {step === "view-document" && (
          <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
            {/* Document Viewer */}
            <Card className="lg:sticky lg:top-20 lg:self-start">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <FileText className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-lg">
                      Visualizar Documento
                    </CardTitle>
                    <CardDescription>
                      Revise o documento antes de assinar
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div
                  className="border-t overflow-hidden bg-gray-50"
                  style={{ height: "calc(100vh - 16rem)" }}
                >
                  <iframe
                    src={documentUrl}
                    className="w-full h-full"
                    title="Documento para assinatura"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Signature Form */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <Shield className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <CardTitle className="text-lg">
                        Confirmar Assinatura
                      </CardTitle>
                      <CardDescription>
                        Digite seu CPF para confirmar
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="cpf">CPF</Label>
                    <Input
                      id="cpf"
                      type="text"
                      placeholder="000.000.000-00"
                      value={cpf}
                      onChange={(e) => setCpf(formatCPF(e.target.value))}
                      maxLength={14}
                      disabled={executeSignatureMutation.isPending}
                    />
                    {cpf &&
                      !validateCPF(cpf) &&
                      cpf.replace(/\D/g, "").length === 11 && (
                        <p className="text-sm text-destructive">CPF inválido</p>
                      )}
                  </div>

                  <Alert className="bg-yellow-50 border-yellow-200">
                    <AlertDescription className="text-yellow-900 text-sm">
                      Ao assinar, você confirma que leu e concorda com o
                      conteúdo do documento.
                    </AlertDescription>
                  </Alert>

                  <Button
                    onClick={handleExecuteSignature}
                    className="w-full"
                    size="lg"
                    disabled={
                      !validateCPF(cpf) || executeSignatureMutation.isPending
                    }
                  >
                    {executeSignatureMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Assinando...
                      </>
                    ) : (
                      "Assinar Documento"
                    )}
                  </Button>
                </CardContent>
              </Card>

              {/* Info adicional */}
              <Alert>
                <Shield className="h-4 w-4" />
                <AlertDescription className="text-sm">
                  <strong>Segurança:</strong> Sua assinatura será registrada de
                  forma segura e criptografada.
                </AlertDescription>
              </Alert>
            </div>
          </div>
        )}

        {step === "success" && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-100">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-xl text-green-600">
                    Documento Assinado com Sucesso!
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Sua assinatura foi registrada
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert className="bg-green-50 border-green-200">
                <AlertDescription className="text-green-900">
                  Seu documento foi assinado com sucesso. Você receberá um email
                  de confirmação em breve.
                </AlertDescription>
              </Alert>

              <div className="space-y-2 text-sm text-muted-foreground">
                <p>✅ Assinatura registrada</p>
                <p>✅ Email de confirmação será enviado</p>
                <p>
                  ✅ Link para download do documento assinado será
                  disponibilizado quando todos os signatários assinarem
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

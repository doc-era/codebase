"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useConfirmEmailMutation } from "@/hooks/api/auth/confirm-email.mutation";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, CheckCircle2, XCircle, Mail } from "lucide-react";
import Link from "next/link";
import { AxiosError } from "axios";
import { AuthLogo } from "@/components/auth/AuthLogo";
import { AuthSidePanel } from "@/components/auth/AuthSidePanel";

function ConfirmEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");
  const confirmEmailMutation = useConfirmEmailMutation();
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    if (token) {
      confirmEmailMutation.mutate({ token });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (confirmEmailMutation.isSuccess) {
      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            router.push("/auth/login");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [confirmEmailMutation.isSuccess, router]);

  if (!token) {
    return (
      <>
        <div className="flex h-full items-center justify-center sm:px-6 md:px-8">
          <div className="flex w-full flex-col gap-6 p-6 sm:max-w-lg text-center">
            <AuthLogo className="gap-3 justify-center" />
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <XCircle className="h-6 w-6 text-destructive" />
            </div>
            <div>
              <h2 className="mb-1.5 text-2xl font-bold">Token Inválido</h2>
              <p className="text-muted-foreground">
                Não foi possível encontrar o token de verificação
              </p>
            </div>
            <Alert variant="destructive">
              <AlertDescription>
                O link de verificação está inválido ou incompleto.
              </AlertDescription>
            </Alert>
            <div className="flex flex-col gap-2">
              <Button asChild>
                <Link href="/auth/resend-verification">
                  Reenviar Email de Verificação
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/auth/login">Voltar para Login</Link>
              </Button>
            </div>
          </div>
        </div>

        <AuthSidePanel
          title="Token Não Encontrado"
          description="O link de verificação pode estar incompleto ou expirado."
          highlightText="Solicite um novo email de verificação"
        />
      </>
    );
  }

  if (confirmEmailMutation.isPending) {
    return (
      <>
        <div className="flex h-full items-center justify-center sm:px-6 md:px-8">
          <div className="flex w-full flex-col gap-6 p-6 sm:max-w-lg text-center">
            <AuthLogo className="gap-3 justify-center" />
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
            <div>
              <h2 className="mb-1.5 text-2xl font-bold">
                Verificando seu email...
              </h2>
              <p className="text-muted-foreground">
                Por favor, aguarde enquanto confirmamos seu email
              </p>
            </div>
          </div>
        </div>

        <AuthSidePanel
          title="Verificação em Andamento"
          description="Estamos processando sua verificação de email. Isso deve levar apenas alguns instantes."
          highlightText="Aguarde, estamos validando seu email"
        />
      </>
    );
  }

  if (confirmEmailMutation.isError) {
    const errorMessage =
      (confirmEmailMutation.error as AxiosError<{ message: string }>)?.response
        ?.data?.message ||
      confirmEmailMutation.error?.message ||
      "Erro ao confirmar email";

    return (
      <>
        <div className="flex h-full items-center justify-center sm:px-6 md:px-8">
          <div className="flex w-full flex-col gap-6 p-6 sm:max-w-lg text-center">
            <AuthLogo className="gap-3 justify-center" />
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <XCircle className="h-6 w-6 text-destructive" />
            </div>
            <div>
              <h2 className="mb-1.5 text-2xl font-bold">Erro na Verificação</h2>
              <p className="text-muted-foreground">
                Não foi possível verificar seu email
              </p>
            </div>
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
            <div className="flex flex-col gap-2">
              <Button asChild>
                <Link href="/auth/resend-verification">
                  <Mail className="mr-2 h-4 w-4" />
                  Reenviar Email de Verificação
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/auth/login">Voltar para Login</Link>
              </Button>
            </div>
          </div>
        </div>

        <AuthSidePanel
          title="Falha na Verificação"
          description="Houve um problema ao verificar seu email. Isso pode acontecer se o link expirou ou já foi utilizado."
          highlightText="Solicite um novo email de verificação"
        />
      </>
    );
  }

  if (confirmEmailMutation.isSuccess) {
    return (
      <>
        <div className="flex h-full items-center justify-center sm:px-6 md:px-8">
          <div className="flex w-full flex-col gap-6 p-6 sm:max-w-lg text-center">
            <AuthLogo className="gap-3 justify-center" />
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
              <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h2 className="mb-1.5 text-2xl font-bold">
                Email Verificado com Sucesso!
              </h2>
              <p className="text-muted-foreground">
                Seu email foi confirmado. Redirecionando para login em{" "}
                {countdown} segundo{countdown !== 1 ? "s" : ""}...
              </p>
            </div>
            <Button className="w-full" asChild>
              <Link href="/auth/login">Ir para Login Agora</Link>
            </Button>
          </div>
        </div>

        <AuthSidePanel
          title="Bem-vindo ao Doc Era!"
          description="Seu email foi verificado com sucesso. Agora você tem acesso completo a todos os recursos da plataforma."
          highlightText="Sua conta está ativa e pronta para uso"
        />
      </>
    );
  }

  return null;
}

export default function ConfirmEmailPage() {
  return (
    <Suspense
      fallback={
        <>
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
          <AuthSidePanel
            title="Confirmação de Email"
            description="Aguarde enquanto carregamos a página de confirmação."
            highlightText="Carregando..."
          />
        </>
      }
    >
      <ConfirmEmailContent />
    </Suspense>
  );
}

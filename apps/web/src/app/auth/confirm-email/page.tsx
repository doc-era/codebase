"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useConfirmEmailMutation } from "@/hooks/api/auth/confirm-email.mutation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, CheckCircle2, XCircle, Mail } from "lucide-react";
import Link from "next/link";
import { AxiosError } from "axios";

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
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <XCircle className="h-6 w-6 text-destructive" />
            </div>
            <CardTitle>Token Inválido</CardTitle>
            <CardDescription>
              Não foi possível encontrar o token de verificação
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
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
          </CardContent>
        </Card>
      </div>
    );
  }

  if (confirmEmailMutation.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
            <CardTitle>Verificando seu email...</CardTitle>
            <CardDescription>
              Por favor, aguarde enquanto confirmamos seu email
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (confirmEmailMutation.isError) {
    const errorMessage =
      (confirmEmailMutation.error as AxiosError<{ message: string }>)?.response
        ?.data?.message ||
      confirmEmailMutation.error?.message ||
      "Erro ao confirmar email";

    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <XCircle className="h-6 w-6 text-destructive" />
            </div>
            <CardTitle>Erro na Verificação</CardTitle>
            <CardDescription>
              Não foi possível verificar seu email
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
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
          </CardContent>
        </Card>
      </div>
    );
  }

  if (confirmEmailMutation.isSuccess) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
              <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <CardTitle>Email Verificado com Sucesso!</CardTitle>
            <CardDescription>
              Seu email foi confirmado. Redirecionando para login em {countdown}{" "}
              segundo{countdown !== 1 ? "s" : ""}...
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" asChild>
              <Link href="/auth/login">Ir para Login Agora</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}

export default function ConfirmEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <ConfirmEmailContent />
    </Suspense>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, CheckCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useForgotPasswordMutation } from "@/hooks/api/auth/forgot-password.mutation";
import { AuthLogo } from "@/components/auth/AuthLogo";
import { AuthSidePanel } from "@/components/auth/AuthSidePanel";

const forgotPasswordSchema = z.object({
  email: z.email("Por favor, forneça um endereço de email válido"),
});

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [isSuccess, setIsSuccess] = useState(false);
  const forgotPasswordMutation = useForgotPasswordMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = (data: ForgotPasswordFormData) => {
    forgotPasswordMutation.mutate(data, {
      onSuccess: () => {
        setIsSuccess(true);
      },
    });
  };

  if (isSuccess) {
    return (
      <>
        <div className="flex h-full items-center justify-center sm:px-6 md:px-8">
          <div className="flex w-full flex-col gap-6 p-6 sm:max-w-lg text-center">
            <AuthLogo className="gap-3 justify-center" />
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
              <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h2 className="mb-1.5 text-2xl font-bold">Email Enviado!</h2>
              <p className="text-muted-foreground">
                Se uma conta com este email existir, um link de redefinição de
                senha foi enviado.
              </p>
            </div>
            <Link href="/auth/login">
              <Button variant="outline" className="w-full">
                Voltar ao Login
              </Button>
            </Link>
          </div>
        </div>

        <AuthSidePanel
          title="Recuperação de Senha"
          description="Em breve você receberá um email com as instruções para criar uma nova senha."
          highlightText="Verifique sua caixa de entrada e spam"
        />
      </>
    );
  }

  return (
    <>
      <div className="flex h-full items-center justify-center sm:px-6 md:px-8">
        <div className="flex w-full flex-col gap-6 p-6 sm:max-w-lg">
          <AuthLogo className="gap-3" />

          <div>
            <h2 className="mb-1.5 text-2xl font-semibold">
              Esqueceu sua senha?
            </h2>
            <p className="text-muted-foreground">
              Digite seu email e enviaremos um link para redefinir sua senha
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {forgotPasswordMutation.error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {forgotPasswordMutation.error.message}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="usuario@exemplo.com"
                {...register("email")}
                className={errors.email ? "border-destructive" : ""}
              />
              {errors.email && (
                <p className="text-sm text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={forgotPasswordMutation.isPending}
            >
              {forgotPasswordMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Enviando...
                </>
              ) : (
                "Enviar Link de Redefinição"
              )}
            </Button>

            <div className="text-center text-sm">
              <span className="text-muted-foreground">Lembrou da senha? </span>
              <Link
                href="/auth/login"
                className="text-foreground hover:underline"
              >
                Voltar ao login
              </Link>
            </div>
          </form>
        </div>
      </div>

      <AuthSidePanel
        title="Precisa de ajuda?"
        description="Não se preocupe, é comum esquecer senhas. Estamos aqui para ajudá-lo a recuperar o acesso à sua conta de forma rápida e segura."
        highlightText="Seu email de recuperação será enviado em instantes"
      />
    </>
  );
}

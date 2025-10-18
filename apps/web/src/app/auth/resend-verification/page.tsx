"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useResendVerificationMutation } from "@/hooks/api/auth/resend-verification.mutation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Mail, CheckCircle2, AlertCircle } from "lucide-react";
import Link from "next/link";
import { AxiosError } from "axios";
import { AuthLogo } from "@/components/auth/AuthLogo";
import { AuthSidePanel } from "@/components/auth/AuthSidePanel";

const formSchema = z.object({
  email: z.string().min(1, "Email é obrigatório").email("Email inválido"),
});

type FormData = z.infer<typeof formSchema>;

export default function ResendVerificationPage() {
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const resendMutation = useResendVerificationMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
  });

  const onSubmit = async (data: FormData) => {
    setSuccessMessage(null);

    const response = await resendMutation.mutateAsync(data);
    setSuccessMessage(response.message);
  };

  const errorMessage = resendMutation.isError
    ? (resendMutation.error as AxiosError<{ message: string }>)?.response?.data
        ?.message ||
      resendMutation.error?.message ||
      "Erro ao enviar email"
    : null;

  return (
    <>
      <div className="flex h-full items-center justify-center sm:px-6 md:px-8">
        <div className="flex w-full flex-col gap-6 p-6 sm:max-w-lg">
          <AuthLogo className="gap-3" />

          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Mail className="h-6 w-6 text-primary" />
            </div>
            <h2 className="mb-1.5 text-2xl font-semibold">
              Reenviar Email de Verificação
            </h2>
            <p className="text-muted-foreground">
              Digite seu email para receber um novo link de verificação
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {successMessage && (
              <Alert className="bg-green-50 text-green-900 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800">
                <CheckCircle2 className="h-4 w-4" />
                <AlertDescription>{successMessage}</AlertDescription>
              </Alert>
            )}

            {errorMessage && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="seu@email.com"
                {...register("email")}
                disabled={resendMutation.isPending}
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
              disabled={resendMutation.isPending}
            >
              {resendMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Enviando...
                </>
              ) : (
                <>
                  <Mail className="mr-2 h-4 w-4" />
                  Enviar Email de Verificação
                </>
              )}
            </Button>

            <div className="text-center">
              <Button variant="link" asChild>
                <Link href="/auth/login">Voltar para Login</Link>
              </Button>
            </div>
          </form>
        </div>
      </div>

      <AuthSidePanel
        title="Verificação de Email"
        description="A verificação de email é uma etapa importante para garantir a segurança da sua conta e acesso completo aos recursos."
        highlightText="Confira sua caixa de entrada e spam"
      />
    </>
  );
}

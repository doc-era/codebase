"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Eye, EyeOff, Loader2, CheckCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useResetPasswordMutation } from "@/hooks/api/auth/reset-password.mutation";
import { AuthLogo } from "@/components/auth/AuthLogo";
import { AuthSidePanel } from "@/components/auth/AuthSidePanel";

const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(8, "Senha deve ter pelo menos 8 caracteres"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Senhas não coincidem",
    path: ["confirmPassword"],
  });

type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

function ResetPasswordForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetPasswordMutation = useResetPasswordMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
  });

  useEffect(() => {
    const tokenParam = searchParams.get("token");
    if (!tokenParam) {
      router.push("/auth/forgot-password");
      return;
    }
    setToken(tokenParam);
  }, [searchParams, router]);

  const onSubmit = (data: ResetPasswordFormData) => {
    if (!token) return;

    resetPasswordMutation.mutate(
      { token, newPassword: data.newPassword },
      {
        onSuccess: () => {
          setIsSuccess(true);
        },
      }
    );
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
              <h2 className="mb-1.5 text-2xl font-bold">Senha Redefinida!</h2>
              <p className="text-muted-foreground">
                Sua senha foi redefinida com sucesso. Agora você pode fazer
                login com sua nova senha.
              </p>
            </div>
            <Link href="/auth/login">
              <Button className="w-full">Fazer Login</Button>
            </Link>
          </div>
        </div>

        <AuthSidePanel
          title="Senha Atualizada com Sucesso"
          description="Sua senha foi alterada. Agora você pode fazer login com suas novas credenciais."
          highlightText="Sua conta está segura e protegida"
        />
      </>
    );
  }

  if (!token) {
    return (
      <>
        <div className="flex h-full items-center justify-center sm:px-6 md:px-8">
          <div className="flex w-full flex-col gap-6 p-6 sm:max-w-lg text-center">
            <AuthLogo className="gap-3 justify-center" />
            <div>
              <h2 className="mb-1.5 text-2xl font-bold">Token Inválido</h2>
              <p className="text-muted-foreground">
                O token de redefinição de senha é inválido ou expirou.
              </p>
            </div>
            <Link href="/auth/forgot-password">
              <Button variant="outline" className="w-full">
                Solicitar Novo Link
              </Button>
            </Link>
          </div>
        </div>

        <AuthSidePanel
          title="Link Expirado"
          description="Por motivos de segurança, os links de redefinição de senha expiram após algum tempo."
          highlightText="Solicite um novo link para continuar"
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
            <h2 className="mb-1.5 text-2xl font-semibold">Redefinir Senha</h2>
            <p className="text-muted-foreground">
              Digite sua nova senha abaixo
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {resetPasswordMutation.error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {resetPasswordMutation.error.message}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="newPassword">Nova Senha</Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showPassword ? "text" : "password"}
                  placeholder="Mínimo 8 caracteres"
                  {...register("newPassword")}
                  className={errors.newPassword ? "border-destructive" : ""}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              {errors.newPassword && (
                <p className="text-sm text-destructive">
                  {errors.newPassword.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmar Nova Senha</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Digite a senha novamente"
                  {...register("confirmPassword")}
                  className={errors.confirmPassword ? "border-destructive" : ""}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              {errors.confirmPassword && (
                <p className="text-sm text-destructive">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={resetPasswordMutation.isPending}
            >
              {resetPasswordMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Redefinindo...
                </>
              ) : (
                "Redefinir Senha"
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
        title="Crie uma Senha Segura"
        description="Use uma senha forte com pelo menos 8 caracteres. Recomendamos combinar letras, números e caracteres especiais."
        highlightText="Proteja sua conta com uma senha única"
      />
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <>
          <div className="flex h-full items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
          <AuthSidePanel
            title="Redefinição de Senha"
            description="Aguarde enquanto carregamos a página de redefinição."
            highlightText="Carregando..."
          />
        </>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}

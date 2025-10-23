"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Eye, EyeOff, Loader2, Mail, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLoginMutation } from "@/hooks/api/auth/login.mutation";
import { useOrganization } from "@/contexts/OrganizationContext";
import { AuthLogo } from "@/components/auth/AuthLogo";
import { AuthSidePanel } from "@/components/auth/AuthSidePanel";
import { useGoogleAnalytics } from "@/hooks/use-google-analytics";

const loginSchema = z.object({
  email: z.email("Por favor, forneça um endereço de email válido"),
  password: z.string().min(8, "Senha deve ter pelo menos 8 caracteres"),
});

type LoginFormData = z.infer<typeof loginSchema>;

interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
  message: string;
}

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();
  const { setOrganizations, setCurrentOrganization } = useOrganization();
  const loginMutation = useLoginMutation();
  const {
    trackLoginStart,
    trackLoginSubmit,
    trackLoginSuccess,
    trackLoginError,
    trackForgotPasswordClick,
  } = useGoogleAnalytics();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = (data: LoginFormData) => {
    trackLoginSubmit();
    loginMutation.mutate(data, {
      onSuccess: (response) => {
        trackLoginSuccess();
        console.log(response.organizations);
        // Save organizations to context
        setOrganizations(response.organizations);

        // Redirect to first organization
        if (response.organizations.length > 0) {
          const firstOrg = response.organizations[0];
          setCurrentOrganization(firstOrg);
          router.push(`/dashboard/${firstOrg.id}`);
        } else {
          // No organizations, redirect to a setup page or dashboard
          router.push("/dashboard");
        }
      },
      onError: (error: unknown) => {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        trackLoginError(errorMessage);
      },
    });
  };

  return (
    <>
      <div className="flex h-full items-center justify-center space-y-6 sm:px-6 md:px-8">
        <div className="flex w-full flex-col gap-6 p-6 sm:max-w-lg">
          <AuthLogo className="gap-3" />

          <div>
            <h2 className="mb-1.5 text-2xl font-semibold">
              Bem-vindo de volta
            </h2>
            <p className="text-muted-foreground">
              Selecione o método para fazer login:
            </p>
          </div>

          {/* <div className="flex flex-wrap gap-4 sm:gap-6">
            <Button variant="outline" className="grow" disabled>
              <Chrome className="mr-2 h-4 w-4" />
              Login com Google
            </Button>
            <Button variant="outline" className="grow" disabled>
              Login com Facebook
            </Button>
          </div> */}

          {/* <div className="flex items-center gap-4">
            <Separator className="flex-1" />
            <p className="text-sm text-muted-foreground">
              Ou continue com Email
            </p>
            <Separator className="flex-1" />
          </div> */}

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
            onChange={() => trackLoginStart()}
          >
            {loginMutation.error && (
              <>
                {(
                  (loginMutation.error as ApiError)?.response?.data?.message ||
                  loginMutation.error.message
                )
                  ?.toLowerCase()
                  .includes("confirme seu email") ? (
                  <Alert className="bg-yellow-50 text-yellow-900 border-yellow-200 dark:bg-yellow-900/20 dark:text-yellow-400 dark:border-yellow-800">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="space-y-2">
                      <div>
                        <strong>Email não verificado</strong>
                      </div>
                      <div>
                        Por favor, confirme seu email antes de fazer login.
                      </div>
                      <div className="pt-2">
                        <Link
                          href="/auth/resend-verification"
                          className="text-sm underline hover:no-underline inline-flex items-center gap-1 font-medium"
                        >
                          <Mail className="h-3 w-3" />
                          Reenviar email de verificação
                        </Link>
                      </div>
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {(loginMutation.error as ApiError)?.response?.data
                        ?.message || loginMutation.error.message}
                    </AlertDescription>
                  </Alert>
                )}
              </>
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

            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Sua senha"
                  {...register("password")}
                  className={errors.password ? "border-destructive" : ""}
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
              {errors.password && (
                <p className="text-sm text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end">
              <Link
                href="/auth/forgot-password"
                onClick={() => trackForgotPasswordClick()}
                className="text-sm text-primary hover:underline"
              >
                Esqueceu sua senha?
              </Link>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                "Entrar"
              )}
            </Button>

            <div className="text-center text-sm">
              <span className="text-muted-foreground">Não tem uma conta? </span>
              <Link
                href="/auth/register"
                className="text-foreground hover:underline"
              >
                Cadastre-se
              </Link>
            </div>
          </form>
        </div>
      </div>

      <AuthSidePanel
        title="Bem-vindo de volta ao Doc Era"
        description="Acesse sua conta e gerencie seus documentos, organizações e muito mais de forma simples e segura."
        highlightText="Entre agora e tenha acesso completo à plataforma"
      />
    </>
  );
}

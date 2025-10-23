"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Eye, EyeOff, Loader2, Mail, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useRegisterMutation } from "@/hooks/api/auth/register.mutation";
import { AuthLogo } from "@/components/auth/AuthLogo";
import { AuthSidePanel } from "@/components/auth/AuthSidePanel";
import { useGoogleAnalytics } from "@/hooks/use-google-analytics";

const registerSchema = z
  .object({
    firstName: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
    lastName: z.string().min(2, "Sobrenome deve ter pelo menos 2 caracteres"),
    email: z.email("Por favor, forneça um endereço de email válido"),
    password: z.string().min(8, "Senha deve ter pelo menos 8 caracteres"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Senhas não coincidem",
    path: ["confirmPassword"],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const registerMutation = useRegisterMutation();
  const {
    trackRegisterStart,
    trackRegisterSubmit,
    trackRegisterSuccess,
    trackRegisterError,
  } = useGoogleAnalytics();

  const invitationToken = searchParams.get("invitation");
  const invitedEmail = searchParams.get("email");

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: invitedEmail || "",
    },
  });

  useEffect(() => {
    if (invitedEmail) {
      setValue("email", invitedEmail);
    }
  }, [invitedEmail, setValue]);

  const onSubmit = (data: RegisterFormData) => {
    trackRegisterSubmit();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { confirmPassword, ...registerData } = data;
    const payload = invitationToken
      ? { ...registerData, invitationToken }
      : registerData;

    registerMutation.mutate(payload, {
      onSuccess: (response) => {
        trackRegisterSuccess();
        if (response.invitedOrganization) {
          // Redirect to invited organization
          router.push(`/dashboard/${response.invitedOrganization.id}`);
        } else {
          setRegisteredEmail(data.email);
        }
      },
      onError: (error: unknown) => {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        trackRegisterError(errorMessage);
      },
    });
  };

  return (
    <>
      <div className="flex h-full items-center justify-center space-y-6 sm:px-6 md:px-8 overflow-y-auto">
        <div className="flex w-full flex-col gap-6 p-6 sm:max-w-lg">
          <AuthLogo className="gap-3" />

          <div>
            <h2 className="mb-1.5 text-2xl font-semibold">
              {invitationToken ? "Aceitar Convite" : "Criar Conta"}
            </h2>
            <p className="text-muted-foreground">
              {invitationToken
                ? "Complete o cadastro para aceitar o convite"
                : "Selecione o método para criar sua conta:"}
            </p>
          </div>

          {/* {!invitationToken && (
            <>
              <div className="flex flex-wrap gap-4 sm:gap-6">
                <Button variant="outline" className="grow" disabled>
                  <Chrome className="mr-2 h-4 w-4" />
                  Cadastro com Google
                </Button>
                <Button variant="outline" className="grow" disabled>
                  Cadastro com Facebook
                </Button>
              </div>

              <div className="flex items-center gap-4">
                <Separator className="flex-1" />
                <p className="text-sm text-muted-foreground">
                  Ou continue com Email
                </p>
                <Separator className="flex-1" />
              </div>
            </>
          )} */}

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
            onChange={() => trackRegisterStart()}
          >
            {registerMutation.isSuccess && registeredEmail && (
              <Alert className="bg-green-50 text-green-900 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800">
                <CheckCircle2 className="h-4 w-4" />
                <AlertDescription className="space-y-2">
                  <div>
                    <strong>Cadastro realizado com sucesso!</strong>
                  </div>
                  <div>
                    Enviamos um email de verificação para{" "}
                    <strong>{registeredEmail}</strong>. Por favor, verifique sua
                    caixa de entrada e siga as instruções para confirmar seu
                    email.
                  </div>
                  <div className="pt-2">
                    <Link
                      href="/auth/resend-verification"
                      className="text-sm underline hover:no-underline inline-flex items-center gap-1"
                    >
                      <Mail className="h-3 w-3" />
                      Não recebeu o email? Clique aqui para reenviar
                    </Link>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {registerMutation.error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {registerMutation.error.message}
                </AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">Nome</Label>
                <Input
                  id="firstName"
                  placeholder="João"
                  {...register("firstName")}
                  className={errors.firstName ? "border-destructive" : ""}
                />
                {errors.firstName && (
                  <p className="text-sm text-destructive">
                    {errors.firstName.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="lastName">Sobrenome</Label>
                <Input
                  id="lastName"
                  placeholder="Silva"
                  {...register("lastName")}
                  className={errors.lastName ? "border-destructive" : ""}
                />
                {errors.lastName && (
                  <p className="text-sm text-destructive">
                    {errors.lastName.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="usuario@exemplo.com"
                {...register("email")}
                className={errors.email ? "border-destructive" : ""}
                readOnly={!!invitedEmail}
                disabled={!!invitedEmail}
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
                  placeholder="Mínimo 8 caracteres"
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

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmar Senha</Label>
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
              disabled={registerMutation.isPending}
            >
              {registerMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Criando conta...
                </>
              ) : (
                "Criar Conta"
              )}
            </Button>

            <div className="text-center text-sm">
              <span className="text-muted-foreground">Já tem uma conta? </span>
              <Link
                href="/auth/login"
                className="text-foreground hover:underline"
              >
                Faça login
              </Link>
            </div>
          </form>
        </div>
      </div>

      <AuthSidePanel
        title="Junte-se ao Doc Era hoje"
        description="Crie sua conta e comece a gerenciar seus documentos e organizações de forma eficiente e colaborativa."
        highlightText="Cadastre-se agora e aproveite todos os recursos da plataforma"
      />
    </>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { AlertCircle, Eye, EyeOff, Loader2, Mail, UserPlus } from "lucide-react";

import { cn } from "@/lib/utils";
import { useLoginMutation } from "@/hooks/api/auth/login.mutation";
import { setCurrentOrgId } from "@/lib/session";
import { AuthBrandPanel } from "@/components/auth/AuthBrandPanel";
import { DocEraLogo } from "@/components/auth/DocEraLogo";
import { useGoogleAnalytics } from "@/hooks/use-google-analytics";
import { useLocale } from "next-intl";
import { setLocaleCookie } from "@/i18n/locale-cookie";
import { isSupportedLocale } from "@/components/i18n/LanguageSelect";

const loginSchema = z.object({
  email: z.email("Digite um e-mail completo, como nome@empresa.com.br."),
  password: z.string().min(8, "A senha tem pelo menos 8 caracteres."),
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

// Doc Era design system: TextField, lg size (44px) on auth screens.
const inputClass =
  "h-11 w-full rounded-de-md border border-de-border-strong bg-de-surface px-3 text-sm text-de-ink placeholder:text-de-ink-subtle transition-colors hover:border-de-ink-muted focus:border-de-focus-ring focus:outline-2 focus:outline-offset-0 focus:outline-de-focus-ring aria-[invalid=true]:border-de-danger";

const linkClass =
  "font-medium text-de-brand-ink underline-offset-2 hover:underline focus-visible:rounded-de-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="flex items-center gap-1.5 text-xs font-medium text-de-danger">
      <AlertCircle className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      {message}
    </p>
  );
}

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();
  const locale = useLocale();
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
    watch,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = (data: LoginFormData) => {
    trackLoginSubmit();
    loginMutation.mutate(data, {
      onSuccess: (response) => {
        trackLoginSuccess();

        // The account's language wins over this browser's. A client-side push
        // keeps the root layout (and its messages), so load the page instead.
        const accountLocale =
          isSupportedLocale(response.language) && response.language !== locale ? response.language : null;
        if (accountLocale) setLocaleCookie(accountLocale);
        const go = (path: string) => (accountLocale ? window.location.assign(path) : router.push(path));

        // Back to where the person was sent from (e.g. an invitation link).
        // Only paths on this site: "/x" yes, "//other.com" or "https://…" no.
        const redirect = new URLSearchParams(window.location.search).get("redirect");
        if (redirect && redirect.startsWith("/") && !redirect.startsWith("//") && !redirect.includes("\\")) {
          if (response.organizations.length > 0) {
            setCurrentOrgId(response.organizations[0].id);
          }
          go(redirect);
          return;
        }

        // Redirect to first organization
        if (response.organizations.length > 0) {
          const firstOrg = response.organizations[0];
          setCurrentOrgId(firstOrg.id);

          go(`/dashboard/${firstOrg.id}`);
        } else {
          // No organizations, redirect to a setup page or dashboard
          go("/dashboard");
        }
      },
      onError: (error: unknown) => {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        trackLoginError(errorMessage);
      },
    });
  };

  const apiErrorMessage = loginMutation.error
    ? (loginMutation.error as ApiError)?.response?.data?.message ||
      loginMutation.error.message
    : undefined;
  const isUnverified = !!apiErrorMessage
    ?.toLowerCase()
    .includes("confirme seu email");
  const typedEmail = watch("email");

  return (
    <>
      <main className="flex min-h-dvh min-w-0 flex-col gap-8 bg-de-surface px-6 py-10 font-de-sans text-sm text-de-ink sm:px-[clamp(24px,5vw,72px)]">
        <DocEraLogo className="self-start" />

        <div className="flex flex-1 items-center justify-center">
          <form
            onSubmit={handleSubmit(onSubmit)}
            onChange={() => trackLoginStart()}
            noValidate
            className="flex w-full max-w-[400px] flex-col gap-6"
          >
            <div className="flex flex-col gap-2">
              <h1 className="m-0 font-de-display text-[32px] leading-10 font-semibold tracking-[-0.01em] text-de-ink">
                Entrar na sua conta
              </h1>
              <p className="m-0 text-base leading-6 text-de-ink-muted">
                Use o e-mail e a senha da sua conta Doc Era.
              </p>
            </div>

            {apiErrorMessage &&
              (isUnverified ? (
                <div
                  role="alert"
                  className="flex gap-3 rounded-de-md bg-de-warning-soft px-4 py-3 text-sm text-de-ink"
                >
                  <Mail className="mt-0.5 size-4 shrink-0 text-de-warning" strokeWidth={1.75} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <strong className="block font-semibold">
                      Confirme seu e-mail para entrar
                    </strong>
                    {typedEmail
                      ? `Enviamos um link de confirmação para ${typedEmail}. Abra o e-mail e clique no link para ativar sua conta.`
                      : "Enviamos um link de confirmação para o seu e-mail. Abra o e-mail e clique no link para ativar sua conta."}
                    <div className="mt-2">
                      <Link href="/auth/resend-verification" className={linkClass}>
                        Reenviar e-mail de confirmação
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  role="alert"
                  className="flex gap-3 rounded-de-md bg-de-danger-soft px-4 py-3 text-sm text-de-ink"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-de-danger" strokeWidth={1.75} aria-hidden="true" />
                  <div className="min-w-0 flex-1">{apiErrorMessage}</div>
                </div>
              ))}

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-[13px] leading-[18px] font-medium text-de-ink">
                  E-mail
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nome@empresa.com.br"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  className={inputClass}
                  {...register("email")}
                />
                <FieldError id="email-error" message={errors.email?.message} />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="password" className="text-[13px] leading-[18px] font-medium text-de-ink">
                    Senha
                  </label>
                  <Link
                    href="/auth/forgot-password"
                    onClick={() => trackForgotPasswordClick()}
                    className={cn(linkClass, "text-[13px] leading-[18px]")}
                  >
                    Esqueci minha senha
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Sua senha"
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? "password-error" : undefined}
                    className={cn(inputClass, "pr-11")}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={showPassword}
                    className="absolute top-2 right-2 grid size-7 place-items-center rounded-de-sm text-de-ink-muted transition-colors hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-de-focus-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>
                </div>
                <FieldError id="password-error" message={errors.password?.message} />
              </div>
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-de-md bg-de-brand px-[18px] text-[15px] font-medium text-de-on-brand shadow-de-sm transition-colors hover:bg-de-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loginMutation.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Entrando…
                </>
              ) : (
                "Entrar"
              )}
            </button>

            <p className="m-0 text-center text-de-ink-muted">
              Não tem uma conta?{" "}
              <Link href="/auth/register" className={linkClass}>
                Criar conta
              </Link>
            </p>

            <div className="flex items-start gap-3 border-t border-de-border pt-5 text-[13px] leading-[18px] text-de-ink-muted">
              <UserPlus className="mt-px size-4 shrink-0 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Sua empresa já usa o Doc Era? Peça um convite ao administrador da
                organização para acessar os documentos da equipe.
              </span>
            </div>
          </form>
        </div>

        <footer className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-de-ink-subtle">
          <span>© {new Date().getFullYear()} Doc Era</span>
          <Link href="/terms" className="text-de-ink-muted hover:underline">
            Termos de uso
          </Link>
          <Link href="/privacy" className="text-de-ink-muted hover:underline">
            Política de privacidade
          </Link>
        </footer>
      </main>

      <AuthBrandPanel />
    </>
  );
}

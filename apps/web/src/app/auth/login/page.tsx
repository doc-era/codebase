"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { AlertCircle, Eye, EyeOff, Loader2, Mail, UserPlus } from "lucide-react";

import { cn } from "@/lib/utils";
import { useLoginMutation } from "@/hooks/api/auth/login.mutation";
import { setCurrentOrgId } from "@/lib/session";
import { AuthPage } from "@/components/auth/AuthKit";
import { useGoogleAnalytics } from "@/hooks/use-google-analytics";
import { useLocale, useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import { setLocaleCookie } from "@/i18n/locale-cookie";
import { isSupportedLocale } from "@/components/i18n/LanguageSelect";

function makeLoginSchema(t: Translate) {
  return z.object({
    email: z.email(t("auth.validation.emailInvalid")),
    password: z.string().min(8, t("auth.validation.loginPasswordMin")),
  });
}

type LoginFormData = z.infer<ReturnType<typeof makeLoginSchema>>;

const EMAIL_NOT_CONFIRMED_CODE = "errors.auth.emailNotConfirmed";

interface ApiError {
  response?: {
    data?: {
      message?: string;
      code?: string;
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
  const t = useTranslations();
  const loginSchema = useMemo(() => makeLoginSchema(t), [t]);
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
  const isUnverified =
    (loginMutation.error as ApiError | null)?.response?.data?.code === EMAIL_NOT_CONFIRMED_CODE;
  const typedEmail = watch("email");

  return (
    <AuthPage>
          <form
            onSubmit={handleSubmit(onSubmit)}
            onChange={() => trackLoginStart()}
            noValidate
            className="flex flex-col gap-6"
          >
            <div className="flex flex-col gap-2">
              <h1 className="m-0 font-de-display text-[32px] leading-10 font-semibold tracking-[-0.01em] text-de-ink">
                {t("auth.login.title")}
              </h1>
              <p className="m-0 text-base leading-6 text-de-ink-muted">
                {t("auth.login.subtitle")}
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
                      {t("auth.login.unverified.title")}
                    </strong>
                    {typedEmail
                      ? t("auth.login.unverified.withEmail", { email: typedEmail })
                      : t("auth.login.unverified.withoutEmail")}
                    <div className="mt-2">
                      <Link href="/auth/resend-verification" className={linkClass}>
                        {t("auth.login.unverified.resend")}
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
                  {t("auth.fields.email")}
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder={t("auth.fields.emailPlaceholder")}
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
                    {t("auth.fields.password")}
                  </label>
                  <Link
                    href="/auth/forgot-password"
                    onClick={() => trackForgotPasswordClick()}
                    className={cn(linkClass, "text-[13px] leading-[18px]")}
                  >
                    {t("auth.login.forgot")}
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder={t("auth.login.passwordPlaceholder")}
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? "password-error" : undefined}
                    className={cn(inputClass, "pr-11")}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? t("auth.kit.hidePassword") : t("auth.kit.showPassword")}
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
                  {t("auth.login.submitting")}
                </>
              ) : (
                t("auth.login.submit")
              )}
            </button>

            <p className="m-0 text-center text-de-ink-muted">
              {t("auth.login.noAccount")}{" "}
              <Link href="/auth/register" className={linkClass}>
                {t("auth.login.createAccount")}
              </Link>
            </p>

            <div className="flex items-start gap-3 border-t border-de-border pt-5 text-[13px] leading-[18px] text-de-ink-muted">
              <UserPlus className="mt-px size-4 shrink-0 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {t("auth.login.inviteHint")}
              </span>
            </div>
          </form>
    </AuthPage>
  );
}

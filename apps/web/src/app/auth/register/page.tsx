"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import { useRegisterMutation } from "@/hooks/api/auth/register.mutation";
import { useGoogleAnalytics } from "@/hooks/use-google-analytics";
import {
  AuthField,
  AuthHeading,
  AuthNotice,
  AuthPage,
  AuthPasswordField,
  AuthSubmit,
  apiErrorMessage,
  authLinkClass,
  authSecondaryClass,
} from "@/components/auth/AuthKit";

function makeRegisterSchema(t: Translate) {
  return z
    .object({
      firstName: z.string().trim().min(2, t("auth.validation.firstNameRequired")),
      lastName: z.string().trim().min(2, t("auth.validation.lastNameRequired")),
      email: z.email(t("auth.validation.emailInvalid")),
      password: z.string().min(8, t("auth.validation.passwordMin")),
      confirmPassword: z.string(),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t("auth.validation.passwordsMismatch"),
      path: ["confirmPassword"],
    });
}

type RegisterFormData = z.infer<ReturnType<typeof makeRegisterSchema>>;

export default function RegisterPage() {
  const t = useTranslations();
  const registerSchema = useMemo(() => makeRegisterSchema(t), [t]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const registerMutation = useRegisterMutation();
  const { trackRegisterStart, trackRegisterSubmit, trackRegisterSuccess, trackRegisterError } = useGoogleAnalytics();

  const invitationToken = searchParams.get("invitation");
  const invitedEmail = searchParams.get("email");

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: invitedEmail || "" },
  });

  useEffect(() => {
    if (invitedEmail) setValue("email", invitedEmail);
  }, [invitedEmail, setValue]);

  const onSubmit = (data: RegisterFormData) => {
    trackRegisterSubmit();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { confirmPassword, ...registerData } = data;
    const payload = invitationToken ? { ...registerData, invitationToken } : registerData;
    registerMutation.mutate(payload, {
      onSuccess: (response) => {
        trackRegisterSuccess();
        if (response.invitedOrganization) router.push(`/dashboard/${response.invitedOrganization.id}`);
        else setRegisteredEmail(data.email);
      },
      onError: (error: unknown) => trackRegisterError(error instanceof Error ? error.message : "Unknown error"),
    });
  };

  if (registeredEmail) {
    const sentDescription = t.rich("auth.register.sent.description", {
      email: registeredEmail,
      strong: (chunks) => <strong className="text-de-ink">{chunks}</strong>,
    });
    return (
      <AuthPage>
        <AuthHeading title={t("auth.register.sent.title")}>{sentDescription}</AuthHeading>
        <AuthNotice tone="info">{t("auth.register.sent.notice")}</AuthNotice>
        <Link href="/auth/resend-verification" className={authSecondaryClass}>
          {t("auth.register.sent.resend")}
        </Link>
        <p className="m-0 text-center text-de-ink-muted">
          {t("auth.register.sent.confirmed")}{" "}
          <Link href="/auth/login" className={authLinkClass}>
            {t("auth.register.login")}
          </Link>
        </p>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <AuthHeading title={invitationToken ? t("auth.register.invitedTitle") : t("auth.register.title")}>
        {invitationToken ? t("auth.register.invitedSubtitle") : t("auth.register.subtitle")}
      </AuthHeading>

      {registerMutation.error && (
        <AuthNotice tone="danger">
          {apiErrorMessage(registerMutation.error, t("auth.register.error"))}
        </AuthNotice>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        onChange={() => trackRegisterStart()}
        noValidate
        className="flex flex-col gap-4"
      >
        <div className="grid grid-cols-2 gap-3">
          <AuthField id="firstName" label={t("auth.register.firstName")} autoComplete="given-name" error={errors.firstName?.message} {...register("firstName")} />
          <AuthField id="lastName" label={t("auth.register.lastName")} autoComplete="family-name" error={errors.lastName?.message} {...register("lastName")} />
        </div>
        <AuthField
          id="email"
          type="email"
          label={t("auth.fields.email")}
          autoComplete="email"
          placeholder={t("auth.fields.emailPlaceholder")}
          readOnly={!!invitedEmail}
          hint={invitedEmail ? t("auth.register.invitedEmailHint") : undefined}
          error={errors.email?.message}
          {...register("email")}
        />
        <AuthPasswordField
          id="password"
          label={t("auth.fields.password")}
          autoComplete="new-password"
          hint={t("auth.fields.passwordHint")}
          error={errors.password?.message}
          {...register("password")}
        />
        <AuthPasswordField
          id="confirmPassword"
          label={t("auth.register.confirmPassword")}
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />
        <div className="mt-2">
          <AuthSubmit pending={registerMutation.isPending} pendingLabel={t("auth.register.submitting")}>
            {t("auth.register.submit")}
          </AuthSubmit>
        </div>
      </form>

      <p className="m-0 text-center text-de-ink-muted">
        {t("auth.register.hasAccount")}{" "}
        <Link href={invitationToken ? `/auth/login?redirect=${encodeURIComponent(`/invitations/${invitationToken}`)}` : "/auth/login"} className={authLinkClass}>
          {t("auth.register.login")}
        </Link>
      </p>
    </AuthPage>
  );
}

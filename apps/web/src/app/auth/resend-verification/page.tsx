"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import { useResendVerificationMutation } from "@/hooks/api/auth/resend-verification.mutation";
import {
  AuthField,
  AuthHeading,
  AuthNotice,
  AuthPage,
  AuthSubmit,
  apiErrorMessage,
  authLinkClass,
} from "@/components/auth/AuthKit";

function makeSchema(t: Translate) {
  return z.object({ email: z.email(t("auth.validation.emailInvalid")) });
}
type FormData = z.infer<ReturnType<typeof makeSchema>>;

export default function ResendVerificationPage() {
  const t = useTranslations();
  const schema = useMemo(() => makeSchema(t), [t]);
  const mutation = useResendVerificationMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  return (
    <AuthPage>
      <AuthHeading title={t("auth.resendVerification.title")}>
        {t("auth.resendVerification.description")}
      </AuthHeading>
      {mutation.isSuccess && (
        <AuthNotice tone="success" title={t("auth.resendVerification.successTitle")}>
          {mutation.data?.message || t("auth.resendVerification.successFallback")}
        </AuthNotice>
      )}
      {mutation.isError && (
        <AuthNotice tone="danger">{apiErrorMessage(mutation.error, t("auth.resendVerification.error"))}</AuthNotice>
      )}
      <form noValidate className="flex flex-col gap-4" onSubmit={handleSubmit((d) => mutation.mutate(d))}>
        <AuthField
          id="email"
          type="email"
          label={t("auth.fields.email")}
          autoComplete="email"
          placeholder={t("auth.fields.emailPlaceholder")}
          error={errors.email?.message}
          {...register("email")}
        />
        <AuthSubmit pending={mutation.isPending} pendingLabel={t("auth.resendVerification.submitting")}>
          {t("auth.resendVerification.submit")}
        </AuthSubmit>
      </form>
      <p className="m-0 text-center text-de-ink-muted">
        {t("auth.resendVerification.confirmed")}{" "}
        <Link href="/auth/login" className={authLinkClass}>
          {t("auth.resendVerification.login")}
        </Link>
      </p>
    </AuthPage>
  );
}

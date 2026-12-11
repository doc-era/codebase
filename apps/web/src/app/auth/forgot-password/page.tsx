"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import { useForgotPasswordMutation } from "@/hooks/api/auth/forgot-password.mutation";
import {
  AuthField,
  AuthHeading,
  AuthNotice,
  AuthPage,
  AuthSubmit,
  apiErrorMessage,
  authLinkClass,
  authSecondaryClass,
} from "@/components/auth/AuthKit";

function makeSchema(t: Translate) {
  return z.object({ email: z.email(t("auth.validation.emailInvalid")) });
}
type FormData = z.infer<ReturnType<typeof makeSchema>>;

export default function ForgotPasswordPage() {
  const t = useTranslations();
  const schema = useMemo(() => makeSchema(t), [t]);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const mutation = useForgotPasswordMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  if (sentTo) {
    const sentDescription = t.rich("auth.forgotPassword.sent.description", {
      email: sentTo,
      strong: (chunks) => <strong className="text-de-ink">{chunks}</strong>,
    });
    return (
      <AuthPage>
        <AuthHeading title={t("auth.forgotPassword.sent.title")}>{sentDescription}</AuthHeading>
        <AuthNotice tone="info">{t("auth.forgotPassword.sent.notice")}</AuthNotice>
        <Link href="/auth/login" className={authSecondaryClass}>
          {t("auth.forgotPassword.sent.back")}
        </Link>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <AuthHeading title={t("auth.forgotPassword.title")}>{t("auth.forgotPassword.description")}</AuthHeading>
      {mutation.error && (
        <AuthNotice tone="danger">{apiErrorMessage(mutation.error, t("auth.forgotPassword.error"))}</AuthNotice>
      )}
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((data) => mutation.mutate(data, { onSuccess: () => setSentTo(data.email) }))}
      >
        <AuthField
          id="email"
          type="email"
          label={t("auth.fields.email")}
          autoComplete="email"
          placeholder={t("auth.fields.emailPlaceholder")}
          error={errors.email?.message}
          {...register("email")}
        />
        <AuthSubmit pending={mutation.isPending} pendingLabel={t("auth.forgotPassword.submitting")}>
          {t("auth.forgotPassword.submit")}
        </AuthSubmit>
      </form>
      <p className="m-0 text-center text-de-ink-muted">
        {t("auth.forgotPassword.remembered")}{" "}
        <Link href="/auth/login" className={authLinkClass}>
          {t("auth.forgotPassword.backLink")}
        </Link>
      </p>
    </AuthPage>
  );
}

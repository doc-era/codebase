"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import { useResetPasswordMutation } from "@/hooks/api/auth/reset-password.mutation";
import {
  AuthHeading,
  AuthNotice,
  AuthPage,
  AuthPasswordField,
  AuthSubmit,
  apiErrorMessage,
  authPrimaryClass,
  authSecondaryClass,
} from "@/components/auth/AuthKit";

function makeSchema(t: Translate) {
  return z
    .object({
      newPassword: z.string().min(8, t("auth.validation.passwordMin")),
      confirmPassword: z.string(),
    })
    .refine((d) => d.newPassword === d.confirmPassword, {
      message: t("auth.validation.passwordsMismatch"),
      path: ["confirmPassword"],
    });
}
type FormData = z.infer<ReturnType<typeof makeSchema>>;

export default function ResetPasswordPage() {
  const t = useTranslations();
  const schema = useMemo(() => makeSchema(t), [t]);
  const token = useSearchParams().get("token");
  const [done, setDone] = useState(false);
  const mutation = useResetPasswordMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  if (!token) {
    return (
      <AuthPage>
        <AuthHeading title={t("auth.resetPassword.missing.title")}>
          {t("auth.resetPassword.missing.description")}
        </AuthHeading>
        <Link href="/auth/forgot-password" className={authPrimaryClass}>
          {t("auth.resetPassword.missing.request")}
        </Link>
      </AuthPage>
    );
  }

  if (done) {
    return (
      <AuthPage>
        <AuthHeading title={t("auth.resetPassword.done.title")}>{t("auth.resetPassword.done.description")}</AuthHeading>
        <Link href="/auth/login" className={authPrimaryClass}>
          {t("auth.resetPassword.done.login")}
        </Link>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <AuthHeading title={t("auth.resetPassword.title")}>{t("auth.resetPassword.description")}</AuthHeading>
      {mutation.error && (
        <AuthNotice tone="danger" title={t("auth.resetPassword.errorTitle")}>
          {apiErrorMessage(mutation.error, t("auth.resetPassword.errorFallback"))}
          <div className="mt-2">
            <Link href="/auth/forgot-password" className="font-medium text-de-brand-ink underline-offset-2 hover:underline">
              {t("auth.resetPassword.requestLink")}
            </Link>
          </div>
        </AuthNotice>
      )}
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((d) => mutation.mutate({ token, newPassword: d.newPassword }, { onSuccess: () => setDone(true) }))}
      >
        <AuthPasswordField
          id="newPassword"
          label={t("auth.resetPassword.newPassword")}
          autoComplete="new-password"
          hint={t("auth.fields.passwordHint")}
          error={errors.newPassword?.message}
          {...register("newPassword")}
        />
        <AuthPasswordField
          id="confirmPassword"
          label={t("auth.resetPassword.confirmPassword")}
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />
        <AuthSubmit pending={mutation.isPending} pendingLabel={t("auth.resetPassword.submitting")}>
          {t("auth.resetPassword.submit")}
        </AuthSubmit>
      </form>
      <Link href="/auth/login" className={authSecondaryClass}>
        {t("auth.resetPassword.back")}
      </Link>
    </AuthPage>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useConfirmEmailMutation } from "@/hooks/api/auth/confirm-email.mutation";
import { AuthHeading, AuthNotice, AuthPage, apiErrorMessage, authPrimaryClass, authSecondaryClass } from "@/components/auth/AuthKit";

const REDIRECT_SECONDS = 5;

export default function ConfirmEmailPage() {
  const t = useTranslations();
  const token = useSearchParams().get("token");
  const router = useRouter();
  const mutation = useConfirmEmailMutation();
  const [seconds, setSeconds] = useState(REDIRECT_SECONDS);
  const started = useRef(false);

  // Confirm once, as soon as the page opens with a token.
  useEffect(() => {
    if (token && !started.current) {
      started.current = true;
      mutation.mutate({ token });
    }
  }, [token, mutation]);

  // After confirming, go to the login page on its own.
  useEffect(() => {
    if (!mutation.isSuccess) return;
    if (seconds <= 0) {
      router.push("/auth/login");
      return;
    }
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [mutation.isSuccess, seconds, router]);

  if (!token) {
    return (
      <AuthPage>
        <AuthHeading title={t("auth.confirmEmail.missing.title")}>
          {t("auth.confirmEmail.missing.description")}
        </AuthHeading>
        <Link href="/auth/resend-verification" className={authPrimaryClass}>
          {t("auth.confirmEmail.missing.resend")}
        </Link>
      </AuthPage>
    );
  }

  if (mutation.isError) {
    return (
      <AuthPage>
        <AuthHeading title={t("auth.confirmEmail.failed.title")}>
          {t("auth.confirmEmail.failed.description")}
        </AuthHeading>
        <AuthNotice tone="danger">{apiErrorMessage(mutation.error, t("auth.confirmEmail.failed.fallback"))}</AuthNotice>
        <Link href="/auth/resend-verification" className={authPrimaryClass}>
          {t("auth.confirmEmail.failed.resend")}
        </Link>
        <Link href="/auth/login" className={authSecondaryClass}>
          {t("auth.confirmEmail.failed.login")}
        </Link>
      </AuthPage>
    );
  }

  if (mutation.isSuccess) {
    return (
      <AuthPage>
        <AuthHeading title={t("auth.confirmEmail.success.title")}>
          {t("auth.confirmEmail.success.description", { seconds })}
        </AuthHeading>
        <Link href="/auth/login" className={authPrimaryClass}>
          {t("auth.confirmEmail.success.login")}
        </Link>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <AuthHeading title={t("auth.confirmEmail.pending.title")}>{t("auth.confirmEmail.pending.description")}</AuthHeading>
      <Loader2 className="size-6 animate-spin text-de-brand" aria-label={t("auth.confirmEmail.pending.spinner")} />
    </AuthPage>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useConfirmEmailMutation } from "@/hooks/api/auth/confirm-email.mutation";
import { AuthHeading, AuthNotice, AuthPage, apiErrorMessage, authPrimaryClass, authSecondaryClass } from "@/components/auth/AuthKit";

const REDIRECT_SECONDS = 5;

export default function ConfirmEmailPage() {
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
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [mutation.isSuccess, seconds, router]);

  if (!token) {
    return (
      <AuthPage>
        <AuthHeading title="Link incompleto">
          Este link de confirmação está faltando uma parte. Abra o link do e-mail de novo ou peça outro.
        </AuthHeading>
        <Link href="/auth/resend-verification" className={authPrimaryClass}>
          Enviar um novo e-mail
        </Link>
      </AuthPage>
    );
  }

  if (mutation.isError) {
    return (
      <AuthPage>
        <AuthHeading title="Não foi possível confirmar">
          O link pode ter expirado (ele vale por 24 horas) ou já ter sido usado.
        </AuthHeading>
        <AuthNotice tone="danger">{apiErrorMessage(mutation.error, "Peça um novo e-mail de confirmação.")}</AuthNotice>
        <Link href="/auth/resend-verification" className={authPrimaryClass}>
          Enviar um novo e-mail
        </Link>
        <Link href="/auth/login" className={authSecondaryClass}>
          Já confirmei, quero entrar
        </Link>
      </AuthPage>
    );
  }

  if (mutation.isSuccess) {
    return (
      <AuthPage>
        <AuthHeading title="E-mail confirmado">
          Sua conta está ativa. Vamos para o login em {seconds} {seconds === 1 ? "segundo" : "segundos"}.
        </AuthHeading>
        <Link href="/auth/login" className={authPrimaryClass}>
          Entrar agora
        </Link>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <AuthHeading title="Confirmando o seu e-mail">Só um instante.</AuthHeading>
      <Loader2 className="size-6 animate-spin text-de-brand" aria-label="Confirmando" />
    </AuthPage>
  );
}

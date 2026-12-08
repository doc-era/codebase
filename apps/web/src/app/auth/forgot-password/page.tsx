"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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

const schema = z.object({ email: z.email("Digite um e-mail completo, como nome@empresa.com.br.") });
type FormData = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const mutation = useForgotPasswordMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  if (sentTo) {
    return (
      <AuthPage>
        <AuthHeading title="Confira o seu e-mail">
          Se existir uma conta com <strong className="text-de-ink">{sentTo}</strong>, enviamos um link para criar uma
          nova senha. Ele vale por 24 horas.
        </AuthHeading>
        <AuthNotice tone="info">Não chegou em alguns minutos? Confira a caixa de spam.</AuthNotice>
        <Link href="/auth/login" className={authSecondaryClass}>
          Voltar para o login
        </Link>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <AuthHeading title="Esqueceu a senha?">Digite o e-mail da sua conta. Enviamos um link para criar uma nova.</AuthHeading>
      {mutation.error && (
        <AuthNotice tone="danger">{apiErrorMessage(mutation.error, "Não foi possível enviar agora. Tente de novo.")}</AuthNotice>
      )}
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((data) => mutation.mutate(data, { onSuccess: () => setSentTo(data.email) }))}
      >
        <AuthField
          id="email"
          type="email"
          label="E-mail"
          autoComplete="email"
          placeholder="nome@empresa.com.br"
          error={errors.email?.message}
          {...register("email")}
        />
        <AuthSubmit pending={mutation.isPending} pendingLabel="Enviando…">
          Enviar link
        </AuthSubmit>
      </form>
      <p className="m-0 text-center text-de-ink-muted">
        Lembrou?{" "}
        <Link href="/auth/login" className={authLinkClass}>
          Voltar para o login
        </Link>
      </p>
    </AuthPage>
  );
}

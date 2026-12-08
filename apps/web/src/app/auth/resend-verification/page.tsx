"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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

const schema = z.object({ email: z.email("Digite um e-mail completo, como nome@empresa.com.br.") });
type FormData = z.infer<typeof schema>;

export default function ResendVerificationPage() {
  const mutation = useResendVerificationMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  return (
    <AuthPage>
      <AuthHeading title="Reenviar a confirmação">
        Digite o e-mail da sua conta. Enviamos um novo link para ativá-la, válido por 24 horas.
      </AuthHeading>
      {mutation.isSuccess && (
        <AuthNotice tone="success" title="E-mail enviado">
          {mutation.data?.message || "Confira a sua caixa de entrada e a de spam."}
        </AuthNotice>
      )}
      {mutation.isError && (
        <AuthNotice tone="danger">{apiErrorMessage(mutation.error, "Não foi possível enviar agora. Tente de novo.")}</AuthNotice>
      )}
      <form noValidate className="flex flex-col gap-4" onSubmit={handleSubmit((d) => mutation.mutate(d))}>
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
          Enviar e-mail
        </AuthSubmit>
      </form>
      <p className="m-0 text-center text-de-ink-muted">
        Já confirmou?{" "}
        <Link href="/auth/login" className={authLinkClass}>
          Entrar
        </Link>
      </p>
    </AuthPage>
  );
}

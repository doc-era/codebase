"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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

const schema = z
  .object({
    newPassword: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { message: "As senhas não são iguais.", path: ["confirmPassword"] });
type FormData = z.infer<typeof schema>;

export default function ResetPasswordPage() {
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
        <AuthHeading title="Link incompleto">
          Este link para criar uma nova senha está faltando uma parte. Abra o link do e-mail de novo ou peça outro.
        </AuthHeading>
        <Link href="/auth/forgot-password" className={authPrimaryClass}>
          Pedir um novo link
        </Link>
      </AuthPage>
    );
  }

  if (done) {
    return (
      <AuthPage>
        <AuthHeading title="Senha alterada">Pronto. Entre com a sua nova senha.</AuthHeading>
        <Link href="/auth/login" className={authPrimaryClass}>
          Entrar
        </Link>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <AuthHeading title="Crie uma nova senha">Ela substitui a senha anterior da sua conta.</AuthHeading>
      {mutation.error && (
        <AuthNotice tone="danger" title="Não foi possível alterar a senha">
          {apiErrorMessage(mutation.error, "O link pode ter expirado (ele vale por 24 horas) ou já ter sido usado.")}
          <div className="mt-2">
            <Link href="/auth/forgot-password" className="font-medium text-de-brand-ink underline-offset-2 hover:underline">
              Pedir um novo link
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
          label="Nova senha"
          autoComplete="new-password"
          hint="Pelo menos 8 caracteres."
          error={errors.newPassword?.message}
          {...register("newPassword")}
        />
        <AuthPasswordField
          id="confirmPassword"
          label="Repita a nova senha"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />
        <AuthSubmit pending={mutation.isPending} pendingLabel="Salvando…">
          Salvar nova senha
        </AuthSubmit>
      </form>
      <Link href="/auth/login" className={authSecondaryClass}>
        Voltar para o login
      </Link>
    </AuthPage>
  );
}

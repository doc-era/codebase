"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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

const registerSchema = z
  .object({
    firstName: z.string().trim().min(2, "Digite o seu nome."),
    lastName: z.string().trim().min(2, "Digite o seu sobrenome."),
    email: z.email("Digite um e-mail completo, como nome@empresa.com.br."),
    password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "As senhas não são iguais.",
    path: ["confirmPassword"],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

export default function RegisterPage() {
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
    return (
      <AuthPage>
        <AuthHeading title="Confirme o seu e-mail">
          Enviamos um link para <strong className="text-de-ink">{registeredEmail}</strong>. Abra o e-mail e clique no
          link para ativar a conta. Ele vale por 24 horas.
        </AuthHeading>
        <AuthNotice tone="info">Não chegou? Confira a caixa de spam ou peça um novo e-mail.</AuthNotice>
        <Link href="/auth/resend-verification" className={authSecondaryClass}>
          Enviar o e-mail de novo
        </Link>
        <p className="m-0 text-center text-de-ink-muted">
          Já confirmou?{" "}
          <Link href="/auth/login" className={authLinkClass}>
            Entrar
          </Link>
        </p>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <AuthHeading title={invitationToken ? "Crie sua conta para entrar" : "Criar conta"}>
        {invitationToken
          ? "Depois de criar a conta, você entra direto na organização que te convidou."
          : "Leva menos de um minuto. Você confirma o e\u2011mail no final."}
      </AuthHeading>

      {registerMutation.error && (
        <AuthNotice tone="danger">
          {apiErrorMessage(registerMutation.error, "Não foi possível criar a conta. Tente novamente.")}
        </AuthNotice>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        onChange={() => trackRegisterStart()}
        noValidate
        className="flex flex-col gap-4"
      >
        <div className="grid grid-cols-2 gap-3">
          <AuthField id="firstName" label="Nome" autoComplete="given-name" error={errors.firstName?.message} {...register("firstName")} />
          <AuthField id="lastName" label="Sobrenome" autoComplete="family-name" error={errors.lastName?.message} {...register("lastName")} />
        </div>
        <AuthField
          id="email"
          type="email"
          label="E-mail"
          autoComplete="email"
          placeholder="nome@empresa.com.br"
          readOnly={!!invitedEmail}
          hint={invitedEmail ? "O e-mail do convite." : undefined}
          error={errors.email?.message}
          {...register("email")}
        />
        <AuthPasswordField
          id="password"
          label="Senha"
          autoComplete="new-password"
          hint="Pelo menos 8 caracteres."
          error={errors.password?.message}
          {...register("password")}
        />
        <AuthPasswordField
          id="confirmPassword"
          label="Repita a senha"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />
        <div className="mt-2">
          <AuthSubmit pending={registerMutation.isPending} pendingLabel="Criando conta…">
            Criar conta
          </AuthSubmit>
        </div>
      </form>

      <p className="m-0 text-center text-de-ink-muted">
        Já tem uma conta?{" "}
        <Link href={invitationToken ? `/auth/login?redirect=${encodeURIComponent(`/invitations/${invitationToken}`)}` : "/auth/login"} className={authLinkClass}>
          Entrar
        </Link>
      </p>
    </AuthPage>
  );
}

"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import {
  AuthField,
  AuthHeading,
  AuthNotice,
  AuthPage,
  AuthPasswordField,
  AuthSubmit,
} from "@/components/auth/AuthKit";
import { useAdminLoginMutation } from "@/hooks/api/admin/login.mutation";

const loginSchema = z.object({
  email: z.string().email("Por favor, forneça um endereço de email válido"),
  password: z.string().min(1, "Senha é obrigatória"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function AdminLoginPage() {
  const loginMutation = useAdminLoginMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = (data: LoginFormData) => {
    loginMutation.mutate(data);
  };

  return (
    <AuthPage>
      <AuthHeading title="Painel Administrativo">Digite suas credenciais de administrador</AuthHeading>

      {loginMutation.error && <AuthNotice tone="danger">{loginMutation.error.message}</AuthNotice>}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <AuthField
          id="email"
          type="email"
          label="Email"
          placeholder="admin@exemplo.com"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />

        <AuthPasswordField
          id="password"
          label="Senha"
          placeholder="Sua senha"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />

        <AuthSubmit pending={loginMutation.isPending} pendingLabel="Entrando...">
          Entrar
        </AuthSubmit>
      </form>
    </AuthPage>
  );
}

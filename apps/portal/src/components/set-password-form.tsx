"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/password-input";
import { Spinner } from "@/components/ui/spinner";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { api, getErrorMessage } from "@/lib/api";

const schema = z
  .object({
    password: z
      .string()
      .min(8, "A senha deve ter pelo menos 8 caracteres")
      .max(255, "A senha não pode exceder 255 caracteres"),
    confirmPassword: z.string().min(1, "Confirme a senha"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "As senhas não coincidem",
  });
type Values = z.infer<typeof schema>;

/**
 * Shared by activation (/ativar, which signs the client in) and password
 * reset (/redefinir-senha, which sends them to the login). The link token
 * comes from the e-mail (?token=).
 */
export function SetPasswordForm({
  mode,
}: {
  mode: "activate" | "reset";
}) {
  const searchParams = useSearchParams();
  // Read once and kept in state: the token is then removed from the address
  // bar (history, Referer, shoulder surfing), which also clears searchParams
  const [token] = useState(() => searchParams.get("token") ?? "");
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("token")) return;
    url.searchParams.delete("token");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const isActivate = mode === "activate";

  async function onSubmit(values: Values) {
    try {
      await api.post(isActivate ? "/auth/activate" : "/auth/reset-password", {
        token,
        password: values.password,
      });
      // Full navigation: the new session cookie must be sent on the next request
      window.location.assign(isActivate ? "/" : "/entrar");
    } catch (error) {
      toast.error(getErrorMessage(error, "Link inválido ou expirado"));
    }
  }

  const title = isActivate ? "Crie sua senha" : "Redefinir senha";
  const password = form.watch("password");
  const longEnough = password.length >= 8;

  if (!token) {
    return (
      <AuthShell
        title="Link inválido"
        description="Abra novamente o link que você recebeu por e-mail. Se ele expirou, peça um novo."
      >
        <Button asChild size="lg" className="w-full">
          <Link href={isActivate ? "/entrar" : "/esqueci-senha"}>
            {isActivate ? "Ir para entrar" : "Pedir novo link"}
          </Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={title}
      description={
        isActivate
          ? "Escolha uma senha para acessar os documentos que o escritório compartilha com você."
          : "Escolha uma nova senha para a sua conta."
      }
      note={
        <p className="m-0 text-center">
          {isActivate
            ? "O link do convite vale por 7 dias e só pode ser usado uma vez. Se ele expirou, peça um novo convite ao escritório."
            : "Ao redefinir, você sai de todos os aparelhos em que estava conectado."}
        </p>
      }
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{isActivate ? "Senha" : "Nova senha"}</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="new-password" className="h-11 text-[15px]" {...field} />
                </FormControl>
                <p
                  className={`m-0 flex items-center gap-1.5 text-xs ${longEnough ? "text-de-success" : "text-de-ink-muted"}`}
                >
                  <Check className={`size-3.5 ${longEnough ? "" : "opacity-40"}`} aria-hidden="true" />
                  Pelo menos 8 caracteres
                </p>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirmar senha</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="new-password" className="h-11 text-[15px]" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" size="lg" className="mt-2 w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Spinner />}
            {isActivate ? "Criar senha e entrar" : "Redefinir senha"}
          </Button>
        </form>
      </Form>
    </AuthShell>
  );
}

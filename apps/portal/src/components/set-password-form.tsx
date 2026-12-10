"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

  if (!token) {
    return (
      <AuthShell title={title}>
        <div className="space-y-4 text-sm text-de-ink-muted">
          <p>Link inválido ou incompleto. Abra novamente o link que você recebeu por e-mail.</p>
          <Link href="/entrar" className="text-de-brand-ink underline-offset-4 hover:underline">
            Ir para o login
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={title}
      description={
        isActivate
          ? "Escolha uma senha para acessar seus documentos."
          : "Escolha uma nova senha para a sua conta."
      }
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Senha</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="new-password" {...field} />
                </FormControl>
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
                  <Input type="password" autoComplete="new-password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Spinner />}
            {isActivate ? "Criar senha e entrar" : "Redefinir senha"}
          </Button>
        </form>
      </Form>
    </AuthShell>
  );
}

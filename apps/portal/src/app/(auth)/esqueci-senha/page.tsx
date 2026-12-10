"use client";

import Link from "next/link";
import { useState } from "react";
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

const schema = z.object({
  document: z.string().trim().min(1, "Informe seu CPF ou CNPJ").max(30, "CPF/CNPJ inválido"),
});
type Values = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { document: "" },
  });

  async function onSubmit(values: Values) {
    try {
      await api.post("/auth/forgot-password", values);
      setSent(true);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <AuthShell
      title="Esqueci minha senha"
      description="Informe seu CPF ou CNPJ e enviaremos um link para criar uma nova senha."
    >
      {sent ? (
        <div className="space-y-4 text-sm text-de-ink-muted">
          <p>
            Se houver um cadastro com esse CPF ou CNPJ, você receberá um e-mail com as
            instruções em alguns minutos.
          </p>
          <Link href="/entrar" className="text-de-brand-ink underline-offset-4 hover:underline">
            Voltar para o login
          </Link>
        </div>
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="document"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>CPF ou CNPJ</FormLabel>
                  <FormControl>
                    <Input autoComplete="username" inputMode="numeric" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && <Spinner />}
              Enviar link
            </Button>
            <p className="text-center text-sm">
              <Link href="/entrar" className="text-de-brand-ink underline-offset-4 hover:underline">
                Voltar para o login
              </Link>
            </p>
          </form>
        </Form>
      )}
    </AuthShell>
  );
}

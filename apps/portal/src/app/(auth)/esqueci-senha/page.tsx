"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ChevronLeft, CircleCheck } from "lucide-react";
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

  const back = (
    <Link
      href="/entrar"
      className="inline-flex items-center gap-1.5 self-center text-[13px] leading-[18px] font-medium text-de-brand-ink hover:underline"
    >
      <ChevronLeft className="size-3.5" aria-hidden="true" />
      Voltar para entrar
    </Link>
  );

  return (
    <AuthShell
      title="Esqueci minha senha"
      description="Informe seu CPF ou CNPJ e enviaremos um link para criar uma nova senha."
    >
      {sent ? (
        <>
          <div role="status" className="flex gap-3 rounded-de-md bg-de-success-soft px-4 py-3 text-sm text-de-ink">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-de-success" aria-hidden="true" />
            <div>
              <strong className="block font-semibold">Verifique seu e-mail</strong>
              Se o CPF ou CNPJ tiver acesso ao portal, enviamos um link para o e-mail cadastrado. O link vale por 1 hora.
            </div>
          </div>
          {back}
        </>
      ) : (
        <>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
              <FormField
                control={form.control}
                name="document"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>CPF ou CNPJ</FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="username"
                        inputMode="numeric"
                        placeholder="000.000.000-00"
                        className="h-11 text-[15px]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" size="lg" className="mt-2 w-full" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && <Spinner />}
                Enviar link
              </Button>
            </form>
          </Form>
          {back}
        </>
      )}
    </AuthShell>
  );
}

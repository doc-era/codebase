"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/password-input";
import { LockKeyhole } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { api, getErrorMessage } from "@/lib/api";

const schema = z.object({
  document: z.string().trim().min(1, "Informe seu CPF ou CNPJ").max(30, "CPF/CNPJ inválido"),
  password: z.string().min(1, "Informe sua senha"),
});
type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { document: "", password: "" },
  });

  async function onSubmit(values: Values) {
    try {
      await api.post("/auth/login", values);
      router.replace("/");
    } catch (error) {
      toast.error(getErrorMessage(error, "CPF/CNPJ ou senha inválidos"));
    }
  }

  return (
    <AuthShell
      title="Entrar"
      description="Acesse os documentos que o escritório compartilhou com você."
      note={
        <p className="m-0 flex items-start gap-2">
          <LockKeyhole className="mt-px size-4 shrink-0" aria-hidden="true" />
          <span>Primeiro acesso? Use o link do convite que o escritório enviou para o seu e-mail.</span>
        </p>
      }
    >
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
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-baseline justify-between gap-2">
                  <FormLabel>Senha</FormLabel>
                  <Link
                    href="/esqueci-senha"
                    className="text-[13px] leading-[18px] font-medium text-de-brand-ink hover:underline"
                  >
                    Esqueci minha senha
                  </Link>
                </div>
                <FormControl>
                  <PasswordInput autoComplete="current-password" className="h-11 text-[15px]" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" size="lg" className="mt-2 w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Spinner />}
            Entrar
          </Button>
        </form>
      </Form>
    </AuthShell>
  );
}

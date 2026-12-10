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
    <AuthShell title="Entrar" description="Acesse os documentos compartilhados com você.">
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
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Senha</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="current-password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Spinner />}
            Entrar
          </Button>
          <p className="text-center text-sm">
            <Link href="/esqueci-senha" className="text-de-brand-ink underline-offset-4 hover:underline">
              Esqueci minha senha
            </Link>
          </p>
        </form>
      </Form>
    </AuthShell>
  );
}

"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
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

function makeLoginSchema(t: Translate) {
  return z.object({
    document: z
      .string()
      .trim()
      .min(1, t("portal.auth.validation.documentRequired"))
      .max(30, t("portal.auth.validation.documentInvalid")),
    password: z.string().min(1, t("portal.auth.validation.passwordRequired")),
  });
}
type Values = z.infer<ReturnType<typeof makeLoginSchema>>;

export default function LoginPage() {
  const t = useTranslations();
  const router = useRouter();
  const schema = useMemo(() => makeLoginSchema(t), [t]);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { document: "", password: "" },
  });

  async function onSubmit(values: Values) {
    try {
      await api.post("/auth/login", values);
      router.replace("/");
    } catch (error) {
      toast.error(getErrorMessage(error, t("portal.auth.login.invalidCredentials")));
    }
  }

  return (
    <AuthShell
      title={t("portal.auth.login.title")}
      description={t("portal.auth.login.description")}
      note={
        <p className="m-0 flex items-start gap-2">
          <LockKeyhole className="mt-px size-4 shrink-0" aria-hidden="true" />
          <span>{t("portal.auth.login.firstAccess")}</span>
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
                <FormLabel>{t("portal.auth.documentLabel")}</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="username"
                    inputMode="numeric"
                    placeholder={t("portal.auth.documentPlaceholder")}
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
                  <FormLabel>{t("portal.auth.passwordLabel")}</FormLabel>
                  <Link
                    href="/esqueci-senha"
                    className="text-[13px] leading-[18px] font-medium text-de-brand-ink hover:underline"
                  >
                    {t("portal.auth.login.forgotLink")}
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
            {t("portal.auth.login.submit")}
          </Button>
        </form>
      </Form>
    </AuthShell>
  );
}

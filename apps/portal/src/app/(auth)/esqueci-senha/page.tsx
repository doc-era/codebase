"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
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

function makeForgotSchema(t: Translate) {
  return z.object({
    document: z
      .string()
      .trim()
      .min(1, t("portal.auth.validation.documentRequired"))
      .max(30, t("portal.auth.validation.documentInvalid")),
  });
}
type Values = z.infer<ReturnType<typeof makeForgotSchema>>;

export default function ForgotPasswordPage() {
  const t = useTranslations();
  const [sent, setSent] = useState(false);
  const schema = useMemo(() => makeForgotSchema(t), [t]);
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
      {t("portal.auth.forgot.back")}
    </Link>
  );

  return (
    <AuthShell
      title={t("portal.auth.forgot.title")}
      description={t("portal.auth.forgot.description")}
    >
      {sent ? (
        <>
          <div role="status" className="flex gap-3 rounded-de-md bg-de-success-soft px-4 py-3 text-sm text-de-ink">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-de-success" aria-hidden="true" />
            <div>
              <strong className="block font-semibold">{t("portal.auth.forgot.sentTitle")}</strong>
              {t("portal.auth.forgot.sentBody")}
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
              <Button type="submit" size="lg" className="mt-2 w-full" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && <Spinner />}
                {t("portal.auth.forgot.submit")}
              </Button>
            </form>
          </Form>
          {back}
        </>
      )}
    </AuthShell>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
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

function makeSetPasswordSchema(t: Translate) {
  return z
    .object({
      password: z
        .string()
        .min(8, t("portal.auth.validation.passwordMin"))
        .max(255, t("portal.auth.validation.passwordMax")),
      confirmPassword: z.string().min(1, t("portal.auth.validation.confirmRequired")),
    })
    .refine((v) => v.password === v.confirmPassword, {
      path: ["confirmPassword"],
      message: t("portal.auth.validation.mismatch"),
    });
}
type Values = z.infer<ReturnType<typeof makeSetPasswordSchema>>;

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
  const t = useTranslations();
  const searchParams = useSearchParams();
  const schema = useMemo(() => makeSetPasswordSchema(t), [t]);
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
      toast.error(getErrorMessage(error, t("portal.auth.setPassword.invalidOrExpired")));
    }
  }

  const title = isActivate ? t("portal.auth.setPassword.activateTitle") : t("portal.auth.setPassword.resetTitle");
  const password = form.watch("password");
  const longEnough = password.length >= 8;

  if (!token) {
    return (
      <AuthShell
        title={t("portal.auth.setPassword.invalidTitle")}
        description={t("portal.auth.setPassword.invalidDescription")}
      >
        <Button asChild size="lg" className="w-full">
          <Link href={isActivate ? "/entrar" : "/esqueci-senha"}>
            {isActivate ? t("portal.auth.setPassword.goToLogin") : t("portal.auth.setPassword.requestNewLink")}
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
          ? t("portal.auth.setPassword.activateDescription")
          : t("portal.auth.setPassword.resetDescription")
      }
      note={
        <p className="m-0 text-center">
          {isActivate
            ? t("portal.auth.setPassword.activateNote")
            : t("portal.auth.setPassword.resetNote")}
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
                <FormLabel>{isActivate ? t("portal.auth.passwordLabel") : t("portal.auth.setPassword.newPasswordLabel")}</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="new-password" className="h-11 text-[15px]" {...field} />
                </FormControl>
                <p
                  className={`m-0 flex items-center gap-1.5 text-xs ${longEnough ? "text-de-success" : "text-de-ink-muted"}`}
                >
                  <Check className={`size-3.5 ${longEnough ? "" : "opacity-40"}`} aria-hidden="true" />
                  {t("portal.auth.setPassword.minHint")}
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
                <FormLabel>{t("portal.auth.setPassword.confirmLabel")}</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="new-password" className="h-11 text-[15px]" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" size="lg" className="mt-2 w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Spinner />}
            {isActivate ? t("portal.auth.setPassword.activateSubmit") : t("portal.auth.setPassword.resetSubmit")}
          </Button>
        </form>
      </Form>
    </AuthShell>
  );
}

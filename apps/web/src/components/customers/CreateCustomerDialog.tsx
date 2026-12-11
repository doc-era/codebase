"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Locale } from "@doc-era/i18n";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/de";
import { FieldError } from "@/components/settings/SettingsSection";
import { dialogClass, dialogTitleClass, inputClass, labelClass } from "./ui";
import { useCreateCustomerMutation } from "@/hooks/api/customers/use-create-customer.mutation";
import { LanguageSelect, isSupportedLocale } from "@/components/i18n/LanguageSelect";

const createCustomerSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(255, "Nome muito longo"),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  language: z.custom<Locale>(isSupportedLocale).nullable(),
});

type CreateCustomerFormData = z.infer<typeof createCustomerSchema>;

interface CreateCustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
}

export function CreateCustomerDialog({
  open,
  onOpenChange,
  organizationId,
}: CreateCustomerDialogProps) {
  const t = useTranslations();
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CreateCustomerFormData>({
    resolver: zodResolver(createCustomerSchema),
    defaultValues: { name: "", email: "", language: null },
  });

  const createMutation = useCreateCustomerMutation({ organizationId });

  const onSubmit = (data: CreateCustomerFormData) => {
    createMutation.mutate(
      {
        name: data.name,
        email: data.email || null,
        // Only when chosen: an API without the column rejects unknown fields.
        ...(data.language ? { language: data.language } : {}),
      },
      {
        onSuccess: () => {
          reset();
          onOpenChange(false);
        },
      }
    );
  };

  const handleClose = () => {
    if (!createMutation.isPending) {
      reset();
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${dialogClass} sm:max-w-[480px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>Novo cliente</DialogTitle>
          <DialogDescription>Você poderá completar as informações depois.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {createMutation.isError && (
            <p role="alert" className="m-0 rounded-de-md bg-de-danger-soft px-3 py-2 text-[13px] text-de-danger">
              Não foi possível criar o cliente. Tente novamente.
            </p>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="name" className={labelClass}>
              Nome
            </label>
            <input
              id="name"
              placeholder="Nome do cliente"
              aria-invalid={Boolean(errors.name)}
              className={inputClass}
              {...register("name")}
            />
            <FieldError id="name-error" message={errors.name?.message} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className={labelClass}>
              E-mail <span className="font-normal text-de-ink-subtle">(opcional)</span>
            </label>
            <input
              id="email"
              type="email"
              placeholder="email@exemplo.com"
              aria-invalid={Boolean(errors.email)}
              className={inputClass}
              {...register("email")}
            />
            <FieldError id="email-error" message={errors.email?.message} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="customer-language" className={labelClass}>
              {t("settings.customer.language")}
            </label>
            <Controller
              control={control}
              name="language"
              render={({ field }) => (
                <LanguageSelect
                  id="customer-language"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  defaultOptionLabel={t("settings.customer.languageDefault")}
                  aria-describedby="customer-language-hint"
                  className="max-w-none"
                />
              )}
            />
            <p id="customer-language-hint" className="m-0 text-xs text-de-ink-muted">
              {t("settings.customer.languageHint")}
            </p>
          </div>

          <DialogFooter>
            <Button onClick={handleClose} disabled={createMutation.isPending}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 className="animate-spin" />}
              Criar cliente
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}


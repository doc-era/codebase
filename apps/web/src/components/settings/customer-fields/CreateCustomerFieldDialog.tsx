"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/de";
import { dialogClass, dialogTitleClass, inputClass, textareaClass } from "@/components/customers/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Loader2 } from "lucide-react";
import { useCreateCustomerFieldMutation } from "@/hooks/api/customers/use-create-customer-field.mutation";
import { CustomerFieldType } from "@/hooks/api/customers/use-customer-fields.query";
import type { Translate } from "@/i18n/translate";
import { fieldTypeOptionLabels, fieldTypeValues } from "./field-types";

const createFieldSchema = (t: Translate) =>
  z.object({
    name: z.string().min(2, t("customers.fields.form.nameMin")).max(255),
    key: z
      .string()
      .min(2, t("customers.fields.form.keyMin"))
      .regex(/^[a-z][a-z0-9_]*$/, t("customers.fields.form.keyFormat")),
    type: z.enum(["text", "number", "date", "boolean", "select", "multi_select"]),
    isRequired: z.boolean(),
    defaultValue: z.string().nullable().optional(),
    options: z.array(z.string()).nullable().optional(),
    displayOrder: z.number(),
    isActive: z.boolean(),
  });

type CreateFieldFormData = z.infer<ReturnType<typeof createFieldSchema>>;

interface CreateCustomerFieldDialogProps {
  organizationId: string;
  trigger?: React.ReactNode;
}

export function CreateCustomerFieldDialog({
  organizationId,
  trigger,
}: CreateCustomerFieldDialogProps) {
  const t = useTranslations();
  const schema = useMemo(() => createFieldSchema(t), [t]);
  const [open, setOpen] = useState(false);
  const createMutation = useCreateCustomerFieldMutation({ organizationId });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreateFieldFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      key: "",
      type: "text",
      isRequired: false,
      defaultValue: null,
      options: null,
      displayOrder: 0,
      isActive: true,
    },
  });

  const fieldType = watch("type");
  const needsOptions = fieldType === "select" || fieldType === "multi_select";
  const [optionsText, setOptionsText] = useState("");

  const onSubmit = async (data: CreateFieldFormData) => {
    try {
      const options =
        needsOptions && optionsText.trim()
          ? optionsText.split("\n").filter((opt) => opt.trim())
          : null;

      await createMutation.mutateAsync({
        name: data.name,
        key: data.key,
        type: data.type as CustomerFieldType,
        isRequired: data.isRequired,
        defaultValue: data.defaultValue || null,
        options,
        displayOrder: data.displayOrder,
        isActive: data.isActive,
      });

      reset();
      setOptionsText("");
      setOpen(false);
    } catch {
      // Error is handled by the mutation
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen && !createMutation.isPending) {
      reset();
      setOptionsText("");
    }
    setOpen(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger ? (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      ) : (
        <DialogTrigger asChild>
          <Button size="sm">
            <Plus aria-hidden="true" />
            {t("customers.fields.form.new")}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className={`${dialogClass} max-w-2xl max-h-[90vh] overflow-y-auto`}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle className={dialogTitleClass}>{t("customers.fields.form.createTitle")}</DialogTitle>
            <DialogDescription>
              {t("customers.fields.form.createDescription")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">
                {t("customers.fields.form.name")} <span className="text-de-danger">*</span>
              </Label>
              <Input
                id="name"
                placeholder={t("customers.fields.form.namePlaceholder")}
                {...register("name")}
                className={errors.name ? "border-destructive" : ""}
              />
              {errors.name && (
                <p className="text-sm text-de-danger">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="key">
                {t("customers.fields.form.key")} <span className="text-de-danger">*</span>
              </Label>
              <Input
                id="key"
                placeholder={t("customers.fields.form.keyPlaceholder")}
                {...register("key")}
                className={errors.key ? "border-destructive" : ""}
              />
              {errors.key && (
                <p className="text-sm text-de-danger">{errors.key.message}</p>
              )}
              <p className="text-xs text-de-ink-muted">
                {t("customers.fields.form.keyHint")}
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="type">
                {t("customers.fields.form.type")} <span className="text-de-danger">*</span>
              </Label>
              <Select
                value={watch("type")}
                onValueChange={(value) =>
                  setValue("type", value as CreateFieldFormData["type"])
                }
              >
                <SelectTrigger className={inputClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {fieldTypeValues.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(fieldTypeOptionLabels[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {needsOptions && (
              <div className="grid gap-2">
                <Label htmlFor="options">
                  {t("customers.fields.form.options")} <span className="text-de-danger">*</span>
                </Label>
                <Textarea
                  className={textareaClass}
                  id="options"
                  placeholder={t("customers.fields.form.createOptionsPlaceholder")}
                  value={optionsText}
                  onChange={(e) => setOptionsText(e.target.value)}
                  rows={5}
                />
                <p className="text-xs text-de-ink-muted">
                  {t("customers.fields.form.optionsHint")}
                </p>
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="defaultValue">{t("customers.fields.form.defaultValue")}</Label>
              <Input
                className={inputClass}
                id="defaultValue"
                placeholder={t("customers.fields.form.defaultValuePlaceholder")}
                {...register("defaultValue")}
              />
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="isRequired"
                checked={watch("isRequired")}
                onCheckedChange={(checked) => setValue("isRequired", !!checked)}
              />
              <Label htmlFor="isRequired" className="cursor-pointer">
                {t("customers.fields.form.required")}
              </Label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="isActive"
                checked={watch("isActive")}
                onCheckedChange={(checked) => setValue("isActive", !!checked)}
              />
              <Label htmlFor="isActive" className="cursor-pointer">
                {t("customers.fields.form.active")}
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleOpenChange(false)}
              disabled={createMutation.isPending}
            >
              {t("customers.fields.form.cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t("customers.fields.form.createSubmit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

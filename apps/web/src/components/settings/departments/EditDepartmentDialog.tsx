"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useUpdateDepartmentMutation } from "@/hooks/api/organizations/departments/update-department.mutation";
import { Department } from "@/types/department";

const editDepartmentSchema = (t: Translate) =>
  z.object({
    name: z
      .string()
      .min(2, t("org.departments.form.nameMin"))
      .max(100, t("org.departments.form.nameMax"))
      .optional(),
    description: z.string().max(500, t("org.departments.form.descriptionMax")).optional(),
  });

type EditDepartmentFormData = z.infer<ReturnType<typeof editDepartmentSchema>>;

interface EditDepartmentDialogProps {
  organizationId: string;
  department: Department | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditDepartmentDialog({
  organizationId,
  department,
  open,
  onOpenChange,
}: EditDepartmentDialogProps) {
  const t = useTranslations();
  const schema = useMemo(() => editDepartmentSchema(t), [t]);
  const updateMutation = useUpdateDepartmentMutation({
    organizationId,
    departmentId: department?.id || "",
  });

  const form = useForm<EditDepartmentFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  useEffect(() => {
    if (department) {
      form.reset({
        name: department.name,
        description: department.description || "",
      });
    }
  }, [department, form]);

  const onSubmit = (data: EditDepartmentFormData) => {
    if (!department) return;

    updateMutation.mutate(data, {
      onSuccess: () => {
        onOpenChange(false);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="font-de-sans">
        <DialogHeader>
          <DialogTitle className="font-de-display">{t("org.departments.edit.title")}</DialogTitle>
          <DialogDescription>{t("org.departments.edit.description")}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("org.departments.form.nameLabel")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("org.departments.form.namePlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("org.departments.form.descriptionLabel")}</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={t("org.departments.form.descriptionPlaceholder")}
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t("org.departments.form.cancel")}
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? t("org.departments.edit.submitting") : t("org.departments.edit.submit")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useMemo, useState } from "react";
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
  DialogTrigger,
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
import { useCreateDepartmentMutation } from "@/hooks/api/organizations/departments/create-department.mutation";
import { Plus } from "lucide-react";

const createDepartmentSchema = (t: Translate) =>
  z.object({
    name: z
      .string()
      .min(2, t("org.departments.form.nameMin"))
      .max(100, t("org.departments.form.nameMax")),
    description: z.string().max(500, t("org.departments.form.descriptionMax")).optional(),
  });

type CreateDepartmentFormData = z.infer<ReturnType<typeof createDepartmentSchema>>;

interface CreateDepartmentDialogProps {
  organizationId: string;
  /** Controlled mode (no trigger button): the page opens it from its own buttons. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function CreateDepartmentDialog({
  organizationId,
  open: controlledOpen,
  onOpenChange,
}: CreateDepartmentDialogProps) {
  const t = useTranslations();
  const schema = useMemo(() => createDepartmentSchema(t), [t]);
  const [ownOpen, setOwnOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : ownOpen;
  const setOpen = (value: boolean) => (controlled ? onOpenChange?.(value) : setOwnOpen(value));
  const createMutation = useCreateDepartmentMutation({ organizationId });

  const form = useForm<CreateDepartmentFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  const onSubmit = (data: CreateDepartmentFormData) => {
    createMutation.mutate(data, {
      onSuccess: () => {
        setOpen(false);
        form.reset();
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!controlled && (
        <DialogTrigger asChild>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            {t("org.departments.new")}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="font-de-sans">
        <DialogHeader>
          <DialogTitle className="font-de-display">{t("org.departments.create.title")}</DialogTitle>
          <DialogDescription>{t("org.departments.create.description")}</DialogDescription>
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
                onClick={() => setOpen(false)}
              >
                {t("org.departments.form.cancel")}
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? t("org.departments.create.submitting") : t("org.departments.create.submit")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

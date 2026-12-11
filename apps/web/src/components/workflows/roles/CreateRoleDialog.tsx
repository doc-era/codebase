"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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
import { useCreateRoleMutation } from "@/hooks/api/workflows/roles/use-create-role.mutation";
import { Plus } from "lucide-react";
import type { Translate } from "@/i18n/translate";

function makeCreateRoleSchema(t: Translate) {
  return z.object({
    name: z.string().min(2, t("workflows.roles.form.nameMin")).max(100),
    description: z.string().max(500).optional(),
  });
}

type CreateRoleFormData = z.infer<ReturnType<typeof makeCreateRoleSchema>>;

interface CreateRoleDialogProps {
  organizationId: string;
  trigger?: React.ReactNode;
}

export function CreateRoleDialog({
  organizationId,
  trigger,
}: CreateRoleDialogProps) {
  const t = useTranslations();
  const createRoleSchema = useMemo(() => makeCreateRoleSchema(t), [t]);
  const [open, setOpen] = useState(false);
  const createMutation = useCreateRoleMutation({ organizationId });

  const form = useForm<CreateRoleFormData>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  const onSubmit = (data: CreateRoleFormData) => {
    createMutation.mutate(data, {
      onSuccess: () => {
        setOpen(false);
        form.reset();
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button className="w-full @[600px]:w-auto">
            <Plus className="mr-2 h-4 w-4" />
            {t("workflows.roles.create.trigger")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("workflows.roles.create.title")}</DialogTitle>
          <DialogDescription>
            {t("workflows.roles.create.description")}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("workflows.roles.form.nameLabel")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("workflows.roles.form.namePlaceholder")} {...field} />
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
                  <FormLabel>{t("workflows.roles.form.descriptionLabel")}</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={t("workflows.roles.form.descriptionPlaceholder")}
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
                {t("workflows.roles.form.cancel")}
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending
                  ? t("workflows.roles.create.submitting")
                  : t("workflows.roles.create.submit")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

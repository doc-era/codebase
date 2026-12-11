"use client";

import { useEffect, useMemo } from "react";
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
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { useUpdateRoleMutation } from "@/hooks/api/workflows/roles/use-update-role.mutation";
import { OrganizationRole } from "@/types/approval-workflows";
import type { Translate } from "@/i18n/translate";

function makeEditRoleSchema(t: Translate) {
  return z.object({
    name: z.string().min(2, t("workflows.roles.form.nameMin")).max(100),
    description: z.string().max(500).optional(),
    isActive: z.boolean(),
  });
}

type EditRoleFormData = z.infer<ReturnType<typeof makeEditRoleSchema>>;

interface EditRoleDialogProps {
  role: OrganizationRole;
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditRoleDialog({
  role,
  orgId,
  open,
  onOpenChange,
}: EditRoleDialogProps) {
  const t = useTranslations();
  const editRoleSchema = useMemo(() => makeEditRoleSchema(t), [t]);
  const updateMutation = useUpdateRoleMutation({
    organizationId: orgId,
    roleId: role.id,
  });

  const form = useForm<EditRoleFormData>({
    resolver: zodResolver(editRoleSchema),
    defaultValues: {
      name: role.name,
      description: role.description || "",
      isActive: role.isActive,
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        name: role.name,
        description: role.description || "",
        isActive: role.isActive,
      });
    }
  }, [open, role, form]);

  const onSubmit = (data: EditRoleFormData) => {
    updateMutation.mutate(data, {
      onSuccess: () => {
        onOpenChange(false);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("workflows.roles.edit.title")}</DialogTitle>
          <DialogDescription>
            {t("workflows.roles.edit.description")}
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

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">{t("workflows.roles.edit.activeLabel")}</FormLabel>
                    <FormDescription>
                      {t("workflows.roles.edit.activeHint")}
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t("workflows.roles.form.cancel")}
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending
                  ? t("workflows.roles.edit.submitting")
                  : t("workflows.roles.edit.submit")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

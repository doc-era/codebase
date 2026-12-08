"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Edit2 } from "lucide-react";
import { Button, Panel, PanelHeader } from "@/components/de";
import { ActiveBadge, inputClass, textareaClass } from "@/components/customers/ui";
import { DetailRow } from "@/components/admin/detail-ui";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const formSchema = z.object({
  name: z
    .string()
    .min(3, "Nome deve ter pelo menos 3 caracteres")
    .max(100, "Nome não pode exceder 100 caracteres"),
  description: z
    .string()
    .min(3, "Descrição deve ter pelo menos 3 caracteres")
    .max(255, "Descrição não pode exceder 255 caracteres"),
  isActive: z.boolean(),
});

type FormData = z.infer<typeof formSchema>;

type PermissionSet = {
  name: string;
  description: string;
  isActive: boolean;
};

interface PermissionSetInfoTabProps {
  permissionSet: PermissionSet;
  onUpdate: (data: FormData) => void;
  isUpdating: boolean;
}

export function PermissionSetInfoTab({
  permissionSet,
  onUpdate,
  isUpdating,
}: PermissionSetInfoTabProps) {
  const [isEditing, setIsEditing] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    values: {
      name: permissionSet.name,
      description: permissionSet.description,
      isActive: permissionSet.isActive,
    },
  });

  const onSubmit = (data: FormData) => {
    onUpdate(data);
    setIsEditing(false);
  };

  const handleCancel = () => {
    form.reset();
    setIsEditing(false);
  };

  return (
    <Panel aria-label="Informações básicas">
      <PanelHeader
        title="Informações Básicas"
        description="Edite o nome, descrição e status deste conjunto"
        actions={
          !isEditing && (
            <Button size="sm" onClick={() => setIsEditing(true)}>
              <Edit2 strokeWidth={1.75} aria-hidden="true" />
              Editar
            </Button>
          )
        }
      />
      {isEditing ? (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6 p-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome</FormLabel>
                  <FormControl>
                    <Input className={inputClass} {...field} />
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
                  <FormLabel>Descrição</FormLabel>
                  <FormControl>
                    <Textarea className={textareaClass} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between gap-4 rounded-de-md border border-de-border p-4">
                  <div className="flex flex-col gap-0.5">
                    <FormLabel>Ativo</FormLabel>
                    <FormDescription>Desative para impedir que este conjunto seja aplicado</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" onClick={handleCancel} disabled={isUpdating}>
                Cancelar
              </Button>
              <Button variant="primary" type="submit" disabled={isUpdating}>
                {isUpdating ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </div>
          </form>
        </Form>
      ) : (
        <dl className="m-0">
          <DetailRow label="Nome">{permissionSet.name}</DetailRow>
          <DetailRow label="Descrição">{permissionSet.description}</DetailRow>
          <DetailRow label="Status">
            <ActiveBadge active={permissionSet.isActive} />
          </DetailRow>
        </dl>
      )}
    </Panel>
  );
}

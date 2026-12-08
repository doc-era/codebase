"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import Link from "next/link";
import { Button, buttonClass, Panel, PanelHeader, SkeletonLine } from "@/components/de";
import { inputClass, PageHeader, textareaClass } from "@/components/customers/ui";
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
import { useAdminPermissions } from "@/contexts/AdminPermissionsContext";
import { useCreatePermissionSetMutation } from "@/hooks/api/admin/permissions/create-permission-set.mutation";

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

export default function NewPermissionSetPage() {
  const router = useRouter();
  const { hasPermission, isLoading: permissionsLoading } =
    useAdminPermissions();
  const createMutation = useCreatePermissionSetMutation();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      description: "",
      isActive: true,
    },
  });

  useEffect(() => {
    if (!permissionsLoading && !hasPermission("permissions.manage")) {
      router.push("/admin/dashboard");
    }
  }, [permissionsLoading, hasPermission, router]);

  const onSubmit = (data: FormData) => {
    createMutation.mutate(data);
  };

  if (permissionsLoading) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando">
        <SkeletonLine className="h-16 w-full" />
        <SkeletonLine className="h-64 w-full" />
      </div>
    );
  }

  if (!hasPermission("permissions.manage")) {
    return null;
  }

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title="Novo Conjunto de Permissões"
        description="Crie um novo conjunto e configure as permissões depois"
        crumbs={[{ label: "Conjuntos de Permissões", href: "/admin/dashboard/permission-sets" }, { label: "Novo" }]}
      />

      {/* Form */}
      <Panel aria-label="Informações básicas">
        <PanelHeader title="Informações Básicas" description="Defina o nome e descrição do conjunto de permissões" />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6 p-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome</FormLabel>
                  <FormControl>
                    <Input className={inputClass} placeholder="Ex: Gerente de Conteúdo" {...field} />
                  </FormControl>
                  <FormDescription>Nome único para identificar o conjunto</FormDescription>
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
                    <Textarea
                      className={textareaClass}
                      placeholder="Descreva o propósito deste conjunto de permissões"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>Descrição clara sobre o uso deste conjunto</FormDescription>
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
                    <FormDescription>Conjuntos inativos não são aplicados aos administradores</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Link
                href="/admin/dashboard/permission-sets"
                aria-disabled={createMutation.isPending}
                className={buttonClass({
                  className: createMutation.isPending ? "pointer-events-none opacity-45" : undefined,
                })}
              >
                Cancelar
              </Link>
              <Button variant="primary" type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Criando..." : "Criar Conjunto"}
              </Button>
            </div>
          </form>
        </Form>
      </Panel>
    </div>
  );
}

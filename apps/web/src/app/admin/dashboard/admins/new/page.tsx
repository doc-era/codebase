"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { Button, buttonClass, Panel, PanelHeader, SkeletonLine } from "@/components/de";
import { iconButtonClass, inputClass, PageHeader } from "@/components/customers/ui";
import { cn } from "@/lib/utils";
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
import { useAdminPermissions } from "@/contexts/AdminPermissionsContext";
import { useCreateAdminMutation } from "@/hooks/api/admin/admins/create-admin.mutation";
import { usePermissionSetsListQuery } from "@/hooks/api/admin/permissions/use-permission-sets-list.query";
import { PermissionSetSelector } from "@/components/admin/PermissionSetSelector";
import { InlineError } from "@/components/de";

const formSchema = z.object({
  email: z.email("Email inválido"),
  password: z
    .string()
    .min(8, "Senha deve ter pelo menos 8 caracteres")
    .max(255, "Senha não pode exceder 255 caracteres"),
  firstName: z
    .string()
    .min(2, "Nome deve ter pelo menos 2 caracteres")
    .max(100, "Nome não pode exceder 100 caracteres"),
  lastName: z
    .string()
    .min(2, "Sobrenome deve ter pelo menos 2 caracteres")
    .max(100, "Sobrenome não pode exceder 100 caracteres"),
  isActive: z.boolean(),
  permissionSetIds: z.array(z.string()).optional(),
});

type FormData = z.infer<typeof formSchema>;

export default function NewAdminPage() {
  const router = useRouter();
  const { hasPermission, isLoading: permissionsLoading } =
    useAdminPermissions();
  const [showPassword, setShowPassword] = useState(false);
  const [selectedPermissionSetIds, setSelectedPermissionSetIds] = useState<
    string[]
  >([]);

  const createMutation = useCreateAdminMutation();
  const {
    data: permissionSetsData,
    isLoading: isLoadingPermissionSets,
    isError: permissionSetsFailed,
    refetch: retryPermissionSets,
    isRefetching: isRetryingPermissionSets,
  } = usePermissionSetsListQuery();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
      firstName: "",
      lastName: "",
      isActive: true,
      permissionSetIds: [],
    },
  });

  useEffect(() => {
    if (!permissionsLoading && !hasPermission("admins.create")) {
      router.push("/admin/dashboard");
    }
  }, [permissionsLoading, hasPermission, router]);

  const onSubmit = (data: FormData) => {
    createMutation.mutate({
      ...data,
      permissionSetIds: selectedPermissionSetIds,
    });
  };

  if (permissionsLoading || isLoadingPermissionSets) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando">
        <SkeletonLine className="h-16 w-full" />
        <SkeletonLine className="h-64 w-full" />
      </div>
    );
  }

  if (!hasPermission("admins.create")) {
    return null;
  }

  const permissionSets = permissionSetsData || [];

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title="Novo Administrador"
        description="Crie um novo administrador do sistema"
        crumbs={[{ label: "Administradores", href: "/admin/dashboard/admins" }, { label: "Novo" }]}
      />

      {/* Form */}
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5">
          <Panel aria-label="Informações básicas">
            <PanelHeader title="Informações Básicas" description="Preencha as informações do novo administrador" />
            <div className="flex flex-col gap-6 p-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome</FormLabel>
                      <FormControl>
                        <Input className={inputClass} placeholder="Ex: João" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sobrenome</FormLabel>
                      <FormControl>
                        <Input className={inputClass} placeholder="Ex: Silva" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input className={inputClass} type="email" placeholder="admin@example.com" {...field} />
                    </FormControl>
                    <FormDescription>Email único usado para login</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Senha</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          className={cn(inputClass, "pr-10")}
                          type={showPassword ? "text" : "password"}
                          placeholder="Senha segura"
                          {...field}
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                          className={cn(iconButtonClass, "absolute top-0.5 right-0.5")}
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? <EyeOff /> : <Eye />}
                        </button>
                      </div>
                    </FormControl>
                    <FormDescription>Mínimo de 8 caracteres</FormDescription>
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
                      <FormDescription>O administrador poderá fazer login quando ativo</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </Panel>

          <Panel aria-label="Conjuntos de permissões">
            <PanelHeader
              title="Conjuntos de Permissões"
              description="Atribua conjuntos de permissões ao administrador (opcional)"
            />
            <div className="p-6">
              {permissionSetsFailed ? (
                <InlineError onRetry={retryPermissionSets} retrying={isRetryingPermissionSets}>
                  Não foi possível carregar os conjuntos de permissões.
                </InlineError>
              ) : (
                <PermissionSetSelector
                  permissionSets={permissionSets}
                  selectedSetIds={selectedPermissionSetIds}
                  onChange={setSelectedPermissionSetIds}
                />
              )}
            </div>
          </Panel>

          <div className="flex justify-end gap-2">
            <Link
              href="/admin/dashboard/admins"
              aria-disabled={createMutation.isPending}
              className={buttonClass({
                className: createMutation.isPending ? "pointer-events-none opacity-45" : undefined,
              })}
            >
              Cancelar
            </Link>
            <Button variant="primary" type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Criando..." : "Criar Administrador"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}

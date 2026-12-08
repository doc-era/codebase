"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Button } from "@/components/ui/button";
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
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!hasPermission("admins.create")) {
    return null;
  }

  const permissionSets = permissionSetsData || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/admin/dashboard/admins">
          <Button aria-label="Voltar" variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Novo Administrador
          </h1>
          <p className="text-muted-foreground mt-2">
            Crie um novo administrador do sistema
          </p>
        </div>
      </div>

      {/* Form */}
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Informações Básicas</CardTitle>
              <CardDescription>
                Preencha as informações do novo administrador
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex: João" {...field} />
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
                        <Input placeholder="Ex: Silva" {...field} />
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
                      <Input
                        type="email"
                        placeholder="admin@example.com"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Email único usado para login
                    </FormDescription>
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
                          type={showPassword ? "text" : "password"}
                          placeholder="Senha segura"
                          {...field}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </Button>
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
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Ativo</FormLabel>
                      <FormDescription>
                        O administrador poderá fazer login quando ativo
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Conjuntos de Permissões</CardTitle>
              <CardDescription>
                Atribua conjuntos de permissões ao administrador (opcional)
              </CardDescription>
            </CardHeader>
            <CardContent>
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
            </CardContent>
          </Card>

          <div className="flex gap-4 justify-end">
            <Link href="/admin/dashboard/admins">
              <Button
                type="button"
                variant="outline"
                disabled={createMutation.isPending}
              >
                Cancelar
              </Button>
            </Link>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Criando..." : "Criar Administrador"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}

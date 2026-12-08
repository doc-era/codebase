"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ArrowLeft, Edit2, Trash2, Key, Save } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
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
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useAdminPermissions } from "@/contexts/AdminPermissionsContext";
import { useAdminQuery } from "@/hooks/api/admin/admins/use-admin.query";
import { useUpdateAdminMutation } from "@/hooks/api/admin/admins/update-admin.mutation";
import { useDeleteAdminMutation } from "@/hooks/api/admin/admins/delete-admin.mutation";
import { usePermissionSetsListQuery } from "@/hooks/api/admin/permissions/use-permission-sets-list.query";
import { PermissionSetSelector } from "@/components/admin/PermissionSetSelector";
import { ChangePasswordDialog } from "@/components/admin/ChangePasswordDialog";
import { DeleteConfirmationDialog } from "@/components/admin/DeleteConfirmationDialog";
import { PanelError } from "@/components/de";

const formSchema = z.object({
  email: z
    .string()
    .email("Email inválido")
    .min(5, "Email deve ter pelo menos 5 caracteres")
    .max(255, "Email não pode exceder 255 caracteres"),
  firstName: z
    .string()
    .min(2, "Nome deve ter pelo menos 2 caracteres")
    .max(100, "Nome não pode exceder 100 caracteres"),
  lastName: z
    .string()
    .min(2, "Sobrenome deve ter pelo menos 2 caracteres")
    .max(100, "Sobrenome não pode exceder 100 caracteres"),
  isActive: z.boolean(),
});

type FormData = z.infer<typeof formSchema>;

export default function AdminDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { hasPermission, isLoading: permissionsLoading } =
    useAdminPermissions();

  const [isEditingBasicInfo, setIsEditingBasicInfo] = useState(false);
  const [selectedPermissionSetIds, setSelectedPermissionSetIds] = useState<
    string[]
  >([]);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [changePasswordDialogOpen, setChangePasswordDialogOpen] =
    useState(false);

  const adminQuery = useAdminQuery(id);
  const permissionSetsQuery = usePermissionSetsListQuery();
  const { data: admin, isLoading: isLoadingAdmin } = adminQuery;
  const { data: permissionSetsData, isLoading: isLoadingPermissionSets } =
    permissionSetsQuery;
  const loadFailed = adminQuery.isError || permissionSetsQuery.isError;

  const updateBasicMutation = useUpdateAdminMutation();
  const deleteMutation = useDeleteAdminMutation();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      firstName: "",
      lastName: "",
      isActive: true,
    },
  });

  // Update form and local state when data loads
  useEffect(() => {
    if (admin) {
      form.reset({
        email: admin.email,
        firstName: admin.firstName,
        lastName: admin.lastName,
        isActive: admin.isActive,
      });
      setSelectedPermissionSetIds(admin.permissionSets.map((ps) => ps.id));
    }
  }, [admin, form]);

  // Permission check
  useEffect(() => {
    if (!permissionsLoading && !hasPermission("admins.view")) {
      router.push("/admin/dashboard");
    }
  }, [permissionsLoading, hasPermission, router]);

  const handleUpdateBasicInfo = (data: FormData) => {
    updateBasicMutation.mutate(
      { id, ...data },
      {
        onSuccess: () => {
          setIsEditingBasicInfo(false);
        },
      }
    );
  };

  const handleSavePermissionSets = () => {
    updateBasicMutation.mutate({
      id,
      permissionSetIds: selectedPermissionSetIds,
    });
  };

  const handleDelete = () => {
    deleteMutation.mutate(id);
  };

  if (!permissionsLoading && loadFailed) {
    return (
      <PanelError
        title="Não foi possível carregar o administrador"
        onRetry={() => {
          if (adminQuery.isError) adminQuery.refetch();
          if (permissionSetsQuery.isError) permissionSetsQuery.refetch();
        }}
        retrying={adminQuery.isRefetching || permissionSetsQuery.isRefetching}
      />
    );
  }

  if (
    permissionsLoading ||
    isLoadingAdmin ||
    isLoadingPermissionSets ||
    !admin
  ) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!hasPermission("admins.view")) {
    return null;
  }

  const canEditAdmins = hasPermission("admins.edit");
  const canDeleteAdmins = hasPermission("admins.delete");
  const permissionSets = permissionSetsData || [];
  const originalPermissionSetIds = admin.permissionSets.map((ps) => ps.id);

  const hasUnsavedPermissionSets =
    JSON.stringify([...selectedPermissionSetIds].sort()) !==
    JSON.stringify([...originalPermissionSetIds].sort());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/dashboard/admins">
            <Button aria-label="Voltar" variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight">
                {admin.firstName} {admin.lastName}
              </h1>
              <Badge variant={admin.isActive ? "default" : "secondary"}>
                {admin.isActive ? "Ativo" : "Inativo"}
              </Badge>
            </div>
            <p className="text-muted-foreground mt-2">{admin.email}</p>
          </div>
        </div>
        {canDeleteAdmins && (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Excluir
          </Button>
        )}
      </div>

      {/* Content */}
      <Tabs defaultValue="info" className="space-y-6">
        <TabsList>
          <TabsTrigger value="info">Informações</TabsTrigger>
          <TabsTrigger value="permission-sets">
            Conjuntos de Permissões ({selectedPermissionSetIds.length})
          </TabsTrigger>
          <TabsTrigger value="security">Segurança</TabsTrigger>
        </TabsList>

        {/* Basic Info Tab */}
        <TabsContent value="info" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Informações Básicas</CardTitle>
                  <CardDescription>
                    Edite o nome, email e status do administrador
                  </CardDescription>
                </div>
                {!isEditingBasicInfo && canEditAdmins && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditingBasicInfo(true)}
                  >
                    <Edit2 className="mr-2 h-4 w-4" />
                    Editar
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isEditingBasicInfo ? (
                <Form {...form}>
                  <form
                    onSubmit={form.handleSubmit(handleUpdateBasicInfo)}
                    className="space-y-6"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <FormField
                        control={form.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Nome</FormLabel>
                            <FormControl>
                              <Input {...field} />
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
                              <Input {...field} />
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
                            <Input type="email" {...field} />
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
                            <FormLabel className="text-base">Ativo</FormLabel>
                            <FormDescription>
                              Desative para impedir login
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

                    <div className="flex gap-4 justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          form.reset();
                          setIsEditingBasicInfo(false);
                        }}
                        disabled={updateBasicMutation.isPending}
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="submit"
                        disabled={updateBasicMutation.isPending}
                      >
                        {updateBasicMutation.isPending
                          ? "Salvando..."
                          : "Salvar Alterações"}
                      </Button>
                    </div>
                  </form>
                </Form>
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="text-sm font-medium mb-1">
                      Nome Completo
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {admin.firstName} {admin.lastName}
                    </div>
                  </div>
                  <Separator />
                  <div>
                    <div className="text-sm font-medium mb-1">Email</div>
                    <div className="text-sm text-muted-foreground">
                      {admin.email}
                    </div>
                  </div>
                  <Separator />
                  <div>
                    <div className="text-sm font-medium mb-1">Status</div>
                    <Badge variant={admin.isActive ? "default" : "secondary"}>
                      {admin.isActive ? "Ativo" : "Inativo"}
                    </Badge>
                  </div>
                  <Separator />
                  <div>
                    <div className="text-sm font-medium mb-1">Último Login</div>
                    <div className="text-sm text-muted-foreground">
                      {admin.lastLoginAt
                        ? format(
                            new Date(admin.lastLoginAt),
                            "dd/MM/yyyy 'às' HH:mm",
                            { locale: ptBR }
                          )
                        : "Nunca"}
                    </div>
                  </div>
                  <Separator />
                  <div>
                    <div className="text-sm font-medium mb-1">Criado em</div>
                    <div className="text-sm text-muted-foreground">
                      {format(
                        new Date(admin.createdAt),
                        "dd/MM/yyyy 'às' HH:mm",
                        { locale: ptBR }
                      )}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Permission Sets Tab */}
        <TabsContent value="permission-sets" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Conjuntos de Permissões Atribuídos</CardTitle>
              <CardDescription>
                Gerencie os conjuntos de permissões deste administrador
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <PermissionSetSelector
                permissionSets={permissionSets}
                selectedSetIds={selectedPermissionSetIds}
                onChange={setSelectedPermissionSetIds}
              />

              {hasUnsavedPermissionSets && canEditAdmins && (
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div className="text-sm">
                    Você tem alterações não salvas nos conjuntos de permissões
                  </div>
                  <Button
                    onClick={handleSavePermissionSets}
                    disabled={updateBasicMutation.isPending}
                  >
                    <Save className="mr-2 h-4 w-4" />
                    {updateBasicMutation.isPending
                      ? "Salvando..."
                      : "Salvar Conjuntos"}
                  </Button>
                </div>
              )}

              {/* Display current permission sets */}
              {selectedPermissionSetIds.length > 0 && (
                <div className="space-y-4 mt-6">
                  <h3 className="text-sm font-medium">
                    Detalhes dos Conjuntos
                  </h3>
                  <div className="grid gap-4 md:grid-cols-2">
                    {admin.permissionSets
                      .filter((ps) => selectedPermissionSetIds.includes(ps.id))
                      .map((ps) => (
                        <Card key={ps.id}>
                          <CardHeader>
                            <CardTitle className="text-base">
                              {ps.name}
                            </CardTitle>
                            <CardDescription>{ps.description}</CardDescription>
                          </CardHeader>
                          <CardContent>
                            <div className="text-sm text-muted-foreground">
                              {ps.permissions.length} permissões
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Segurança</CardTitle>
              <CardDescription>
                Gerencie a senha e configurações de segurança
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm font-medium mb-1">Senha</div>
                <div className="text-sm text-muted-foreground mb-4">
                  Altere a senha do administrador
                </div>
                {canEditAdmins && (
                  <Button
                    variant="outline"
                    onClick={() => setChangePasswordDialogOpen(true)}
                  >
                    <Key className="mr-2 h-4 w-4" />
                    Alterar Senha
                  </Button>
                )}
              </div>

              <Separator />

              <div>
                <div className="text-sm font-medium mb-1">Último Login</div>
                <div className="text-sm text-muted-foreground">
                  {admin.lastLoginAt
                    ? format(
                        new Date(admin.lastLoginAt),
                        "dd/MM/yyyy 'às' HH:mm",
                        { locale: ptBR }
                      )
                    : "Este administrador nunca fez login"}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmationDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Excluir Administrador"
        description={`Tem certeza que deseja excluir "${admin.firstName} ${admin.lastName}"? Esta ação não pode ser desfeita.`}
        isLoading={deleteMutation.isPending}
      />

      {/* Change Password Dialog */}
      <ChangePasswordDialog
        open={changePasswordDialogOpen}
        onClose={() => setChangePasswordDialogOpen(false)}
        adminId={id}
        adminName={`${admin.firstName} ${admin.lastName}`}
      />
    </div>
  );
}

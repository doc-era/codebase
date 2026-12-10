"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Edit2, Trash2, Key, Save } from "lucide-react";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button, Panel, PanelHeader, SkeletonLine } from "@/components/de";
import { ActiveBadge, inputClass, PageHeader } from "@/components/customers/ui";
import { DetailRow, sectionTabClass, sectionTabsListClass } from "@/components/admin/detail-ui";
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
  const dateLocale = useDateFnsLocale();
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
      <Panel>
        <PanelError
          title="Não foi possível carregar o administrador"
          onRetry={() => {
            if (adminQuery.isError) adminQuery.refetch();
            if (permissionSetsQuery.isError) permissionSetsQuery.refetch();
          }}
          retrying={adminQuery.isRefetching || permissionSetsQuery.isRefetching}
        />
      </Panel>
    );
  }

  if (
    permissionsLoading ||
    isLoadingAdmin ||
    isLoadingPermissionSets ||
    !admin
  ) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando">
        <SkeletonLine className="h-16 w-full" />
        <SkeletonLine className="h-64 w-full" />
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

  const lastLogin = admin.lastLoginAt
    ? format(new Date(admin.lastLoginAt), "dd/MM/yyyy 'às' HH:mm", { locale: dateLocale })
    : null;

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title={`${admin.firstName} ${admin.lastName}`}
        crumbs={[{ label: "Administradores", href: "/admin/dashboard/admins" }, { label: `${admin.firstName} ${admin.lastName}` }]}
        badge={<ActiveBadge active={admin.isActive} />}
        description={admin.email}
        actions={
          canDeleteAdmins && (
            <Button variant="danger" size="sm" onClick={() => setDeleteDialogOpen(true)}>
              <Trash2 strokeWidth={1.75} aria-hidden="true" />
              Excluir
            </Button>
          )
        }
      />

      {/* Content */}
      <Tabs defaultValue="info" className="gap-5">
        <TabsList className={sectionTabsListClass}>
          <TabsTrigger value="info" className={sectionTabClass}>
            Informações
          </TabsTrigger>
          <TabsTrigger value="permission-sets" className={sectionTabClass}>
            Conjuntos de Permissões ({selectedPermissionSetIds.length})
          </TabsTrigger>
          <TabsTrigger value="security" className={sectionTabClass}>
            Segurança
          </TabsTrigger>
        </TabsList>

        {/* Basic Info Tab */}
        <TabsContent value="info">
          <Panel aria-label="Informações básicas">
            <PanelHeader
              title="Informações Básicas"
              description="Edite o nome, email e status do administrador"
              actions={
                !isEditingBasicInfo &&
                canEditAdmins && (
                  <Button size="sm" onClick={() => setIsEditingBasicInfo(true)}>
                    <Edit2 strokeWidth={1.75} aria-hidden="true" />
                    Editar
                  </Button>
                )
              }
            />
            {isEditingBasicInfo ? (
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleUpdateBasicInfo)} className="flex flex-col gap-6 p-6">
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="firstName"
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
                      name="lastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sobrenome</FormLabel>
                          <FormControl>
                            <Input className={inputClass} {...field} />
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
                          <Input className={inputClass} type="email" {...field} />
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
                          <FormDescription>Desative para impedir login</FormDescription>
                        </div>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      onClick={() => {
                        form.reset();
                        setIsEditingBasicInfo(false);
                      }}
                      disabled={updateBasicMutation.isPending}
                    >
                      Cancelar
                    </Button>
                    <Button variant="primary" type="submit" disabled={updateBasicMutation.isPending}>
                      {updateBasicMutation.isPending ? "Salvando..." : "Salvar alterações"}
                    </Button>
                  </div>
                </form>
              </Form>
            ) : (
              <dl className="m-0">
                <DetailRow label="Nome Completo">
                  {admin.firstName} {admin.lastName}
                </DetailRow>
                <DetailRow label="Email">{admin.email}</DetailRow>
                <DetailRow label="Status">
                  <ActiveBadge active={admin.isActive} />
                </DetailRow>
                <DetailRow label="Último Login">{lastLogin ?? "Nunca"}</DetailRow>
                <DetailRow label="Criado em">
                  {format(new Date(admin.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: dateLocale })}
                </DetailRow>
              </dl>
            )}
          </Panel>
        </TabsContent>

        {/* Permission Sets Tab */}
        <TabsContent value="permission-sets">
          <Panel aria-label="Conjuntos de permissões atribuídos">
            <PanelHeader
              title="Conjuntos de Permissões Atribuídos"
              description="Gerencie os conjuntos de permissões deste administrador"
            />
            <div className="flex flex-col gap-4 p-6">
              <PermissionSetSelector
                permissionSets={permissionSets}
                selectedSetIds={selectedPermissionSetIds}
                onChange={setSelectedPermissionSetIds}
              />

              {hasUnsavedPermissionSets && canEditAdmins && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-de-md bg-de-surface-sunken p-4">
                  <p className="m-0">Você tem alterações não salvas nos conjuntos de permissões</p>
                  <Button variant="primary" onClick={handleSavePermissionSets} disabled={updateBasicMutation.isPending}>
                    <Save strokeWidth={1.75} aria-hidden="true" />
                    {updateBasicMutation.isPending ? "Salvando..." : "Salvar Conjuntos"}
                  </Button>
                </div>
              )}

              {/* Display current permission sets */}
              {selectedPermissionSetIds.length > 0 && (
                <div className="mt-2 flex flex-col gap-3">
                  <h3 className="m-0 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
                    Detalhes dos Conjuntos
                  </h3>
                  <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
                    {admin.permissionSets
                      .filter((ps) => selectedPermissionSetIds.includes(ps.id))
                      .map((ps) => (
                        <li key={ps.id} className="flex flex-col gap-1 rounded-de-md border border-de-border p-4">
                          <span className="font-medium">{ps.name}</span>
                          {ps.description && (
                            <p className="m-0 text-[13px] leading-[18px] text-de-ink-muted">{ps.description}</p>
                          )}
                          <p className="m-0 text-xs leading-4 text-de-ink-subtle">{ps.permissions.length} permissões</p>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
          </Panel>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security">
          <Panel aria-label="Segurança">
            <PanelHeader title="Segurança" description="Gerencie a senha e configurações de segurança" />
            <dl className="m-0">
              <DetailRow label="Senha">
                <div className="flex flex-col items-start gap-3">
                  <span className="text-de-ink-muted">Altere a senha do administrador</span>
                  {canEditAdmins && (
                    <Button size="sm" onClick={() => setChangePasswordDialogOpen(true)}>
                      <Key strokeWidth={1.75} aria-hidden="true" />
                      Alterar senha
                    </Button>
                  )}
                </div>
              </DetailRow>
              <DetailRow label="Último Login">{lastLogin ?? "Este administrador nunca fez login"}</DetailRow>
            </dl>
          </Panel>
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

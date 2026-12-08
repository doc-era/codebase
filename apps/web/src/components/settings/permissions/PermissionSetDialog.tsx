"use client";

import { useEffect, useState } from "react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2 } from "lucide-react";
import { InlineError } from "@/components/de";
import { useOrganizationPermissionsQuery } from "@/hooks/api/organizations/use-organization-permissions.query";
import { isDefaultPermissionSet } from "@/lib/permission-sets";

const ACTION_TRANSLATIONS: Record<string, string> = {
  view: "Visualizar",
  invite: "Convidar",
  edit: "Editar",
  remove: "Remover",
  manage: "Gerenciar",
  create: "Criar",
  delete: "Deletar",
  update: "Atualizar",
  download: "Baixar",
  export: "Exportar",
  read: "Ler",
  "security_alerts.view": "Visualizar Alertas",
  "security_alerts.resolve": "Resolver Alertas",
};

const translateAction = (action: string): string => {
  return ACTION_TRANSLATIONS[action] || action;
};

const schema = z.object({
  name: z.string().min(3, "Nome deve ter pelo menos 3 caracteres").max(100),
  description: z
    .string()
    .min(3, "Descrição deve ter pelo menos 3 caracteres")
    .max(255),
  permissionIds: z
    .array(z.string())
    .min(1, "Selecione pelo menos uma permissão"),
});

type FormData = z.infer<typeof schema>;

type Permission = {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
};

type PermissionSet = {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
};

type PermissionSetDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  permissionSet?: PermissionSet | null;
  onSave: (data: FormData) => void;
  orgId: string;
};

export function PermissionSetDialog({
  open,
  onOpenChange,
  permissionSet,
  onSave,
  orgId,
}: PermissionSetDialogProps) {
  const isEditing = !!permissionSet;
  const isDefaultSet =
    permissionSet && isDefaultPermissionSet(permissionSet.name);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  const {
    data: permissions,
    isLoading: isLoadingPermissions,
    isError: isPermissionsError,
    refetch: refetchPermissions,
    isRefetching: isRefetchingPermissions,
  } = useOrganizationPermissionsQuery(orgId, open);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      description: "",
      permissionIds: [],
    },
  });

  // Group permissions by resource
  const groupedPermissions =
    permissions?.reduce(
      (acc, permission) => {
        if (!acc[permission.resource]) {
          acc[permission.resource] = [];
        }
        acc[permission.resource].push(permission);
        return acc;
      },
      {} as Record<string, Permission[]>
    ) || {};

  useEffect(() => {
    if (open && permissionSet) {
      reset({
        name: permissionSet.name,
        description: permissionSet.description,
        permissionIds: permissionSet.permissions.map((p) => p.id),
      });
      setSelectedPermissions(permissionSet.permissions.map((p) => p.id));
    } else if (open) {
      reset({
        name: "",
        description: "",
        permissionIds: [],
      });
      setSelectedPermissions([]);
    }
  }, [open, permissionSet, reset]);

  const togglePermission = (permissionId: string, checked: boolean) => {
    const newSelected = checked
      ? [...selectedPermissions, permissionId]
      : selectedPermissions.filter((id) => id !== permissionId);

    setSelectedPermissions(newSelected);
    setValue("permissionIds", newSelected, { shouldValidate: true });
  };

  const onSubmit = (data: FormData) => {
    onSave(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? "Editar Conjunto de Permissões"
              : "Criar Conjunto de Permissões"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize os detalhes e permissões do conjunto"
              : "Crie um novo conjunto de permissões para sua organização"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input
              id="name"
              {...register("name")}
              disabled={Boolean(isDefaultSet)}
              placeholder="ex: Desenvolvedor"
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Textarea
              id="description"
              {...register("description")}
              placeholder="Descreva este conjunto de permissões"
              rows={3}
            />
            {errors.description && (
              <p className="text-sm text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Permissões</Label>
            {errors.permissionIds && (
              <p className="text-sm text-destructive">
                {errors.permissionIds.message}
              </p>
            )}
            <ScrollArea className="h-[300px] rounded-md border p-4">
              {isLoadingPermissions ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : isPermissionsError ? (
                <InlineError onRetry={refetchPermissions} retrying={isRefetchingPermissions}>
                  Não foi possível carregar as permissões.
                </InlineError>
              ) : (
                <div className="space-y-4">
                  {Object.entries(groupedPermissions).map(
                    ([resource, perms]) => (
                      <div key={resource}>
                        <h4 className="font-semibold capitalize mb-2">
                          {resource}
                        </h4>
                        <div className="space-y-2 ml-4">
                          {perms.map((permission) => (
                            <div
                              key={permission.id}
                              className="flex items-center space-x-2"
                            >
                              <Checkbox
                                id={permission.id}
                                checked={selectedPermissions.includes(
                                  permission.id
                                )}
                                onCheckedChange={(checked) =>
                                  togglePermission(
                                    permission.id,
                                    checked as boolean
                                  )
                                }
                              />
                              <Label
                                htmlFor={permission.id}
                                className="text-sm font-normal cursor-pointer"
                              >
                                <span className="font-medium">
                                  {translateAction(permission.action)}
                                </span>{" "}
                                - {permission.description}
                              </Label>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}
            </ScrollArea>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoadingPermissions || isPermissionsError}>
              {isEditing ? "Salvar Alterações" : "Criar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

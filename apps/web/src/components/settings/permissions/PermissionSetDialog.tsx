"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import type { Translate } from "@/i18n/translate";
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
import { isDefaultPermissionSet, usePermissionDescription } from "@/lib/permission-sets";

/** Catalog key of each permission `action` label; unknown actions show the raw action. */
const ACTION_LABELS: Record<string, MessageKey> = {
  view: "org.permissions.actions.view",
  invite: "org.permissions.actions.invite",
  edit: "org.permissions.actions.edit",
  remove: "org.permissions.actions.remove",
  manage: "org.permissions.actions.manage",
  create: "org.permissions.actions.create",
  delete: "org.permissions.actions.delete",
  update: "org.permissions.actions.update",
  download: "org.permissions.actions.download",
  export: "org.permissions.actions.export",
  read: "org.permissions.actions.read",
  resolve: "org.permissions.actions.resolve",
  assign: "org.permissions.actions.assign",
  sign: "org.permissions.actions.sign",
  cancel: "org.permissions.actions.cancel",
  create_request: "org.permissions.actions.createRequest",
  link_documents: "org.permissions.actions.linkDocuments",
  manage_fields: "org.permissions.actions.manageFields",
  portal_manage: "org.permissions.actions.portalManage",
  portal_share: "org.permissions.actions.portalShare",
  "security_alerts.view": "org.permissions.actions.securityAlertsView",
  "security_alerts.resolve": "org.permissions.actions.securityAlertsResolve",
};

/** Group headings, keyed by the API's permission `resource`. */
const RESOURCE_LABELS: Record<string, MessageKey> = {
  audit: "org.permissions.resources.audit",
  billing: "org.permissions.resources.billing",
  comments: "org.permissions.resources.comments",
  customers: "org.permissions.resources.customers",
  dates: "org.permissions.resources.dates",
  departments: "org.permissions.resources.departments",
  documents: "org.permissions.resources.documents",
  document_signer: "org.permissions.resources.documentSigner",
  "document-types": "org.permissions.resources.documentTypes",
  folders: "org.permissions.resources.folders",
  members: "org.permissions.resources.members",
  permissions: "org.permissions.resources.permissions",
  roles: "org.permissions.resources.roles",
  "service-flows": "org.permissions.resources.serviceFlows",
  settings: "org.permissions.resources.settings",
  workflows: "org.permissions.resources.workflows",
};

const createSchema = (t: Translate) =>
  z.object({
    name: z
      .string()
      .min(3, t("org.permissions.dialog.nameMin"))
      .max(100, t("org.permissions.dialog.nameMax")),
    description: z
      .string()
      .min(3, t("org.permissions.dialog.descriptionMin"))
      .max(255, t("org.permissions.dialog.descriptionMax")),
    permissionIds: z.array(z.string()).min(1, t("org.permissions.dialog.permissionsMin")),
  });

type FormData = z.infer<ReturnType<typeof createSchema>>;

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
  const t = useTranslations();
  const locale = useLocale();
  const schema = useMemo(() => createSchema(t), [t]);
  const permissionDescription = usePermissionDescription();
  const translateAction = (action: string): string =>
    Object.hasOwn(ACTION_LABELS, action) ? t(ACTION_LABELS[action]) : action;
  const resourceLabel = (resource: string): string =>
    Object.hasOwn(RESOURCE_LABELS, resource) ? t(RESOURCE_LABELS[resource]) : resource;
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
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? t("org.permissions.dialog.editTitle") : t("org.permissions.dialog.createTitle")}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? t("org.permissions.dialog.editDescription")
              : t("org.permissions.dialog.createDescription")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">{t("org.permissions.dialog.name")}</Label>
            <Input
              id="name"
              {...register("name")}
              disabled={Boolean(isDefaultSet)}
              placeholder={t("org.permissions.dialog.namePlaceholder")}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">{t("org.permissions.dialog.descriptionLabel")}</Label>
            <Textarea
              id="description"
              {...register("description")}
              placeholder={t("org.permissions.dialog.descriptionPlaceholder")}
              rows={3}
            />
            {errors.description && (
              <p className="text-sm text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>{t("org.permissions.dialog.permissions")}</Label>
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
                  {t("org.permissions.dialog.loadError")}
                </InlineError>
              ) : (
                <div className="space-y-4">
                  {Object.entries(groupedPermissions)
                    .sort(([a], [b]) => resourceLabel(a).localeCompare(resourceLabel(b), locale))
                    .map(([resource, perms]) => (
                      <div key={resource}>
                        <h4 className="mb-2 font-semibold">{resourceLabel(resource)}</h4>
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
                                title={permissionDescription(permission)}
                                className="text-sm font-normal cursor-pointer"
                              >
                                {translateAction(permission.action)}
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
              {t("org.permissions.dialog.cancel")}
            </Button>
            <Button type="submit" disabled={isLoadingPermissions || isPermissionsError}>
              {isEditing ? t("org.permissions.dialog.save") : t("org.permissions.dialog.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

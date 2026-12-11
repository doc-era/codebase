"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Loader2, MoreHorizontal, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Badge, Button, Panel, PanelEmpty, SkeletonLine } from "@/components/de";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PermissionSetDialog } from "@/components/settings/permissions/PermissionSetDialog";
import { useOrganizationPermissionSetsQuery } from "@/hooks/api/organizations/use-organization-permission-sets.query";
import { useCreateOrganizationPermissionSetMutation } from "@/hooks/api/organizations/create-organization-permission-set.mutation";
import { useUpdateOrganizationPermissionSetMutation } from "@/hooks/api/organizations/update-organization-permission-set.mutation";
import { useDeleteOrganizationPermissionSetMutation } from "@/hooks/api/organizations/delete-organization-permission-set.mutation";
import { SettingsHeader } from "./SettingsSection";
import {
  isDefaultPermissionSet,
  usePermissionSetDescription,
  usePermissionSetName,
  type PermissionSetSystemKey,
} from "@/lib/permission-sets";

type PermissionSet = {
  id: string;
  name: string;
  systemKey: PermissionSetSystemKey | null;
  description: string;
  isActive: boolean;
  permissions: Array<{ id: string; name: string; description: string; resource: string; action: string }>;
  memberCount: number;
};

export const PermissionsSettings = ({ orgId }: { orgId: string }) => {
  const t = useTranslations();
  const locale = useLocale();
  const countFormat = new Intl.NumberFormat(locale);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingSet, setEditingSet] = useState<PermissionSet | null>(null);
  const [deletingSet, setDeletingSet] = useState<PermissionSet | null>(null);
  const permissionSetName = usePermissionSetName();
  const permissionSetDescription = usePermissionSetDescription();

  const { data: permissionSets, isLoading, error } = useOrganizationPermissionSetsQuery(orgId, !!orgId);
  const createMutation = useCreateOrganizationPermissionSetMutation(orgId);
  const updateMutation = useUpdateOrganizationPermissionSetMutation(orgId, editingSet?.id || "");
  const deleteMutation = useDeleteOrganizationPermissionSetMutation(orgId, deletingSet?.id || "");

  const closeDialog = () => {
    setCreateOpen(false);
    setEditingSet(null);
  };

  const handleSave = async (data: { name: string; description: string; permissionIds: string[] }) => {
    try {
      if (editingSet) await updateMutation.mutateAsync(data);
      else await createMutation.mutateAsync(data);
      closeDialog();
    } catch (err) {
      console.error("Failed to save permission set:", err);
    }
  };

  const confirmDelete = async () => {
    if (!deletingSet) return;
    try {
      await deleteMutation.mutateAsync();
      setDeletingSet(null);
    } catch (err) {
      console.error("Failed to delete permission set:", err);
    }
  };

  const sets = (permissionSets ?? []) as PermissionSet[];
  const maxPermissions = Math.max(1, ...sets.map((s) => s.permissions.length));

  return (
    <div className="flex flex-col gap-5">
      <SettingsHeader
        title={t("org.permissions.title")}
        description={t("org.permissions.description")}
        action={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus strokeWidth={1.75} aria-hidden="true" />
            {t("org.permissions.create")}
          </Button>
        }
      />

      {error ? (
        <div role="alert" className="flex gap-3 rounded-de-md bg-de-danger-soft px-4 py-3 text-de-ink">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-de-danger" aria-hidden="true" />
          {t("org.permissions.loadError")}
        </div>
      ) : (
        <Panel>
          {isLoading || !orgId ? (
            <div className="flex flex-col gap-3 p-6" aria-busy="true" aria-label={t("org.permissions.loadingAria")}>
              {[0, 1, 2].map((i) => (
                <SkeletonLine key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : sets.length === 0 ? (
            <PanelEmpty icon={<ShieldCheck strokeWidth={1.75} />} title={t("org.permissions.emptyTitle")}>
              {t("org.permissions.emptyHint")}
            </PanelEmpty>
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead className="bg-de-surface-sunken">
                  <tr className="text-left text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
                    <th className="px-4 py-2.5">{t("org.permissions.columns.set")}</th>
                    <th className="hidden px-4 py-2.5 sm:table-cell">{t("org.permissions.columns.permissions")}</th>
                    <th className="px-4 py-2.5 text-right">{t("org.permissions.columns.members")}</th>
                    <th className="w-12 px-4 py-2.5">
                      <span className="sr-only">{t("org.permissions.columns.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sets.map((set) => {
                    const isDefault = !!set.systemKey || isDefaultPermissionSet(set.name);
                    const displayName = permissionSetName(set);
                    const count = set.permissions.length;
                    const permissionsLabel = t("org.permissions.permissionCount", { count });
                    return (
                      <tr key={set.id} className="border-t border-de-border hover:bg-de-surface-hover">
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-de-ink">{displayName}</span>
                            {isDefault && (
                              <Badge dot={false} className="h-5">
                                {t("org.permissions.default")}
                              </Badge>
                            )}
                            {!set.isActive && (
                              <Badge tone="warning" className="h-5">
                                {t("org.ui.inactive")}
                              </Badge>
                            )}
                          </div>
                          {set.description && (
                            <p className="m-0 mt-0.5 max-w-[46ch] text-[13px] leading-[18px] text-de-ink-muted">{permissionSetDescription(set)}</p>
                          )}
                          <p className="m-0 mt-1 font-de-mono text-xs text-de-ink-muted tabular-nums sm:hidden">{permissionsLabel}</p>
                        </td>
                        <td className="hidden px-4 py-3 sm:table-cell">
                          <div className="flex min-w-[150px] items-center gap-2.5">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-de-surface-sunken" aria-hidden="true">
                              <span className="block h-full rounded-full bg-de-brand-ink" style={{ width: `${(count / maxPermissions) * 100}%` }} />
                            </div>
                            <span className="font-de-mono text-xs whitespace-nowrap text-de-ink-muted tabular-nums">
                              {permissionsLabel}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-de-mono tabular-nums">{countFormat.format(set.memberCount)}</td>
                        <td className="pr-3">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={t("org.permissions.actionsAria", { name: displayName })}
                                className="grid size-8 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
                              >
                                <MoreHorizontal className="size-4" strokeWidth={1.75} />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44 font-de-sans">
                              <DropdownMenuItem onClick={() => setEditingSet(set)}>
                                <Pencil className="mr-2 size-4" />
                                {t("org.permissions.edit")}
                              </DropdownMenuItem>
                              {!isDefault && (
                                <DropdownMenuItem onClick={() => setDeletingSet(set)} className="text-de-danger focus:text-de-danger">
                                  <Trash2 className="mr-2 size-4" />
                                  {t("org.permissions.delete")}
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      <p className="m-0 text-[13px] text-de-ink-muted">{t("org.permissions.defaultNote")}</p>

      <PermissionSetDialog
        open={createOpen || !!editingSet}
        onOpenChange={(open) => !open && closeDialog()}
        permissionSet={editingSet}
        onSave={handleSave}
        orgId={orgId}
      />

      <AlertDialog open={!!deletingSet} onOpenChange={(open) => !open && setDeletingSet(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("org.permissions.deleteTitle", { name: deletingSet?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingSet?.memberCount
                ? t("org.permissions.deleteDescription", { count: deletingSet.memberCount })
                : t("org.permissions.deleteNoMembers")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("org.permissions.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleteMutation.isPending}
              className="bg-de-danger text-de-on-danger hover:bg-de-danger/90"
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              {t("org.permissions.deleteAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

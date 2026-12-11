"use client";

import { useState } from "react";
import { AxiosError } from "axios";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Pencil, UserMinus, UserPlus, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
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
import { Avatar, Button, InlineError, PanelEmpty, PanelError, SkeletonLine } from "@/components/de";
import { useGetDepartmentQuery } from "@/hooks/api/organizations/departments/get-department.query";
import { useMemberDepartments } from "@/hooks/api/organizations/departments/use-member-departments";
import { useAssignMemberDepartmentsMutation } from "@/hooks/api/organizations/departments/assign-member-departments.mutation";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import type { Department } from "@/types/department";
import { AddDepartmentMembersDialog } from "./AddDepartmentMembersDialog";

interface DepartmentMembersSheetProps {
  organizationId: string;
  departmentId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opens the edit dialog for this department. */
  onEdit?: (department: Department) => void;
}

const sectionTitle = "m-0 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase";

/** Side panel with the people in a department. */
export function DepartmentMembersSheet({
  organizationId,
  departmentId,
  open,
  onOpenChange,
  onEdit,
}: DepartmentMembersSheetProps) {
  const t = useTranslations();
  const [addMembersOpen, setAddMembersOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<{ id: string; name: string } | null>(null);

  const {
    data: department,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useGetDepartmentQuery({
    organizationId,
    departmentId: departmentId || "",
    enabled: !!departmentId && open,
  });
  // Removing someone means saving their full list of departments minus this one.
  // Without that list (still loading or failed) removing would wipe their other departments.
  const memberDepartments = useMemberDepartments({ organizationId, enabled: open });
  const { getMemberDepartmentIds } = memberDepartments;
  const canEditMembership = memberDepartments.isSuccess;
  const assignMutation = useAssignMemberDepartmentsMutation({ organizationId });

  const members = department?.members ?? [];
  const currentMemberIds = members.map((m) => m.id);

  const handleRemoveMember = async () => {
    if (!memberToRemove || !departmentId || !canEditMembership) return;
    try {
      const remaining = getMemberDepartmentIds(memberToRemove.id).filter((id) => id !== departmentId);
      await assignMutation.mutateAsync({ memberId: memberToRemove.id, data: { departmentIds: remaining } });
      toast.success(t("org.departments.sheet.removed", { name: memberToRemove.name }));
      setMemberToRemove(null);
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(axiosError.response?.data?.message || t("org.departments.sheet.removeError"));
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 font-de-sans text-sm text-de-ink sm:max-w-[440px] [&>button]:hidden"
        >
          <SheetHeader className="flex-row items-start justify-between gap-3 border-b border-de-border px-5 py-4 text-left">
            <div className="flex min-w-0 flex-col gap-1">
              <SheetTitle className="m-0 truncate font-de-display text-lg leading-[26px] font-semibold text-de-ink">
                {department?.name ?? t("org.departments.sheet.fallbackTitle")}
              </SheetTitle>
              <SheetDescription className="m-0 text-[13px] text-de-ink-muted">
                {department?.description || t("org.departments.noDescription")}
              </SheetDescription>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {department && onEdit && (
                <OrganizationPermissionGuard permission="departments.manage">
                  <button
                    type="button"
                    onClick={() => onEdit(department)}
                    aria-label={t("org.departments.menu.edit")}
                    title={t("org.departments.menu.edit")}
                    className="grid size-8 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
                  >
                    <Pencil className="size-4" strokeWidth={1.75} />
                  </button>
                </OrganizationPermissionGuard>
              )}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label={t("common.ui.close")}
                className="grid size-8 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            </div>
          </SheetHeader>

          <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
            <h3 className={sectionTitle}>
              {t("org.departments.sheet.people")}{!isLoading && !isError && <span className="ml-1.5 font-de-mono tracking-normal normal-case">{members.length}</span>}
            </h3>
            <OrganizationPermissionGuard permission="departments.manage">
              <Button size="sm" variant="secondary" onClick={() => setAddMembersOpen(true)} disabled={!departmentId}>
                <UserPlus strokeWidth={1.75} aria-hidden="true" />
                {t("org.departments.sheet.add")}
              </Button>
            </OrganizationPermissionGuard>
          </div>

          {memberDepartments.isError && (
            <InlineError
              className="mx-5 mb-2"
              onRetry={() => memberDepartments.refetch()}
              retrying={memberDepartments.isRefetching}
            >
              {t("org.departments.sheet.memberDepartmentsError")}
            </InlineError>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto pb-4">
            {isLoading ? (
              <div className="flex flex-col gap-3 px-5 py-2" aria-busy="true">
                <SkeletonLine className="h-9 w-full" />
                <SkeletonLine className="h-9 w-full" />
                <SkeletonLine className="h-9 w-full" />
              </div>
            ) : isError && !department ? (
              <PanelError title={t("org.departments.sheet.loadError")} onRetry={refetch} retrying={isRefetching} />
            ) : members.length === 0 ? (
              <PanelEmpty icon={<UserPlus strokeWidth={1.75} />} title={t("org.departments.sheet.emptyTitle")}>
                {t("org.departments.sheet.empty")}
              </PanelEmpty>
            ) : (
              <ul className="m-0 list-none px-2 py-0">
                {members.map((member) => {
                  const name = `${member.user.firstName} ${member.user.lastName}`.trim();
                  return (
                    <li key={member.id} className="group flex items-center gap-3 rounded-de-md px-3 py-2 hover:bg-de-surface-hover">
                      <Avatar initials={`${member.user.firstName[0] ?? ""}${member.user.lastName[0] ?? ""}`.toUpperCase()} />
                      <div className="min-w-0 flex-1">
                        <p className="m-0 truncate text-[13px] font-medium">{name}</p>
                        <p className="m-0 truncate text-xs text-de-ink-subtle">{member.user.email}</p>
                      </div>
                      <OrganizationPermissionGuard permission="departments.manage">
                        <button
                          type="button"
                          aria-label={t("org.departments.sheet.removeAria", { name })}
                          title={t("org.departments.sheet.remove")}
                          onClick={() => setMemberToRemove({ id: member.id, name })}
                          disabled={assignMutation.isPending || !canEditMembership}
                          className="grid size-8 shrink-0 place-items-center rounded-de-sm text-de-ink-subtle opacity-0 group-hover:opacity-100 hover:bg-de-danger-soft hover:text-de-danger focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-de-focus-ring disabled:opacity-40 max-sm:opacity-100"
                        >
                          <UserMinus className="size-4" strokeWidth={1.75} />
                        </button>
                      </OrganizationPermissionGuard>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {departmentId && (
        <AddDepartmentMembersDialog
          open={addMembersOpen}
          onOpenChange={setAddMembersOpen}
          organizationId={organizationId}
          departmentId={departmentId}
          currentMemberIds={currentMemberIds}
        />
      )}

      <AlertDialog open={!!memberToRemove} onOpenChange={(o) => !o && setMemberToRemove(null)}>
        <AlertDialogContent className="font-de-sans">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-de-display">
              {t("org.departments.sheet.removeTitle", {
                name: memberToRemove?.name ?? "",
                department: department?.name ?? t("org.departments.sheet.thisDepartment"),
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("org.departments.sheet.removeBody")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={assignMutation.isPending}>{t("org.departments.sheet.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveMember}
              disabled={assignMutation.isPending || !canEditMembership}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {assignMutation.isPending ? t("org.departments.sheet.removing") : t("org.departments.sheet.remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

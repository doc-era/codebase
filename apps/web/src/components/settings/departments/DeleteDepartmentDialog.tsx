"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { FileText, Folder, Loader2 } from "lucide-react";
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
import { useDeleteDepartmentMutation } from "@/hooks/api/organizations/departments/delete-department.mutation";
import { useDepartmentExclusiveItemsQuery } from "@/hooks/api/organizations/departments/department-exclusive-items.query";
import { Department } from "@/types/department";
import { InlineError } from "@/components/de";

interface DeleteDepartmentDialogProps {
  organizationId: string;
  department: Department | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SHOWN = 8;

export function DeleteDepartmentDialog({ organizationId, department, open, onOpenChange }: DeleteDepartmentDialogProps) {
  const t = useTranslations();
  const deleteMutation = useDeleteDepartmentMutation({ organizationId });
  const { data: exclusive, isLoading, isError, refetch, isRefetching } = useDepartmentExclusiveItemsQuery({
    organizationId,
    departmentId: department?.id,
    enabled: open,
  });
  const blocked = (exclusive?.total ?? 0) > 0;
  const blockedBody = t.rich("org.departments.delete.blockedBody", {
    count: exclusive?.total ?? 0,
    strong: (chunks) => <strong>{chunks}</strong>,
  });
  // If the check failed we don't know whether items depend on it: don't allow deleting.
  const unverified = isError && !blocked;

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault(); // keep the dialog open until the API answers
    if (!department || blocked || unverified) return;
    deleteMutation.mutate(department.id, {
      onSuccess: () => onOpenChange(false),
      // Something may have been restricted to it in the meantime.
      onError: () => void refetch(),
    });
  };

  const hrefFor = (item: { type: "document" | "folder"; id: string; inTrash: boolean }) =>
    item.inTrash
      ? `/dashboard/${organizationId}/trash`
      : `/dashboard/${organizationId}/documents?itemId=${item.id}&itemType=${item.type}`;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="font-de-sans">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-de-display">
            {blocked
              ? t("org.departments.delete.blockedTitle")
              : t("org.departments.delete.title", { name: department?.name ?? "" })}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-3 text-sm text-de-ink-muted">
              {isLoading ? (
                <p className="m-0 flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {t("org.departments.delete.checking")}
                </p>
              ) : unverified ? (
                <InlineError onRetry={refetch} retrying={isRefetching}>
                  {t("org.departments.delete.checkError")}
                </InlineError>
              ) : blocked && exclusive ? (
                <>
                  <p className="m-0">
                    {blockedBody}
                  </p>
                  <ul className="m-0 flex list-none flex-col gap-1 rounded-de-md border border-de-border p-2">
                    {exclusive.items.slice(0, SHOWN).map((item) => {
                      const Icon = item.type === "folder" ? Folder : FileText;
                      return (
                        <li key={`${item.type}-${item.id}`}>
                          <Link
                            href={hrefFor(item)}
                            onClick={() => onOpenChange(false)}
                            className="flex items-center gap-2 rounded-de-sm px-2 py-1.5 text-de-ink hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:outline-de-focus-ring"
                          >
                            <Icon className="size-4 shrink-0 text-de-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                            <span className="min-w-0 flex-1 truncate">{item.name}</span>
                            {item.inTrash && (
                              <span className="shrink-0 text-xs text-de-ink-subtle">{t("org.departments.delete.inTrash")}</span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                    {exclusive.total > SHOWN && (
                      <li className="px-2 py-1 text-xs text-de-ink-subtle">{t("org.departments.delete.andMore", { count: exclusive.total - SHOWN })}</li>
                    )}
                  </ul>
                </>
              ) : (
                <p className="m-0">
                  {t("org.departments.delete.body", { count: department?.memberCount ?? 0 })}
                </p>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{blocked ? t("org.departments.delete.close") : t("org.departments.delete.cancel")}</AlertDialogCancel>
          {!blocked && (
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isLoading || unverified || deleteMutation.isPending}
              className="bg-destructive hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? t("org.departments.delete.deleting") : t("org.departments.delete.confirm")}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

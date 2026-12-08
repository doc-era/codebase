"use client";

import Link from "next/link";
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
  const deleteMutation = useDeleteDepartmentMutation({ organizationId });
  const { data: exclusive, isLoading, isError, refetch, isRefetching } = useDepartmentExclusiveItemsQuery({
    organizationId,
    departmentId: department?.id,
    enabled: open,
  });
  const blocked = (exclusive?.total ?? 0) > 0;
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
            {blocked ? "Este departamento ainda está em uso" : `Excluir o departamento ${department ? `“${department.name}”` : ""}?`}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-3 text-sm text-de-ink-muted">
              {isLoading ? (
                <p className="m-0 flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Verificando documentos e pastas restritos a ele…
                </p>
              ) : unverified ? (
                <InlineError onRetry={refetch} retrying={isRefetching}>
                  Não foi possível verificar os documentos e pastas restritos a este departamento.
                </InlineError>
              ) : blocked && exclusive ? (
                <>
                  <p className="m-0">
                    {exclusive.total === 1 ? "Um item é restrito" : `${exclusive.total} itens são restritos`}{" "}
                    <strong>somente</strong> a este departamento. Se ele fosse excluído, esses itens ficariam visíveis para
                    toda a organização. Mude o departamento deles (ou acrescente outro) e tente de novo.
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
                            {item.inTrash && <span className="shrink-0 text-xs text-de-ink-subtle">na lixeira</span>}
                          </Link>
                        </li>
                      );
                    })}
                    {exclusive.total > SHOWN && (
                      <li className="px-2 py-1 text-xs text-de-ink-subtle">e mais {exclusive.total - SHOWN}</li>
                    )}
                  </ul>
                </>
              ) : (
                <p className="m-0">
                  {department?.memberCount
                    ? `As ${department.memberCount} pessoas deste departamento deixam de fazer parte dele. `
                    : ""}
                  Nenhum documento ou pasta depende só dele. Não dá para desfazer.
                </p>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{blocked ? "Fechar" : "Cancelar"}</AlertDialogCancel>
          {!blocked && (
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isLoading || unverified || deleteMutation.isPending}
              className="bg-destructive hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Excluindo…" : "Excluir departamento"}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

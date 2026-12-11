"use client";

import { useState } from "react";
import { formatDistanceToNow, format } from "date-fns";
import type { Locale as DateFnsLocale } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { FileText, Folder, History, MoreHorizontal, RotateCcw, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge, Button, Panel, PanelEmpty, PanelError, SkeletonLine, type BadgeTone } from "@/components/de";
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
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useElementWidth } from "@/hooks/use-element-width";
import { usePermanentDeleteMutation, useRestoreItemMutation, useTrashQuery } from "@/hooks/api/documents/trash";
import { EmptyTrashDialog } from "./EmptyTrashDialog";

type ItemType = "document" | "folder" | "version";
type Filter = "all" | ItemType;

type TrashItem = NonNullable<ReturnType<typeof useTrashQuery>["data"]>["items"][number];

/** Matches the API's cleanup job (cleanup-trash.task.ts). */
const RETENTION_DAYS = 30;
const PAGE_SIZE = 20;
/** Below this width the table becomes a stacked list. */
const LIST_BELOW = 640;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Tudo" },
  { id: "document", label: "Documentos" },
  { id: "folder", label: "Pastas" },
  { id: "version", label: "Versões" },
];

const TYPE_NOUN: Record<ItemType, string> = { document: "documento", folder: "pasta", version: "versão" };

function TypeIcon({ type }: { type: ItemType }) {
  const Icon = type === "folder" ? Folder : type === "version" ? History : FileText;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-de-sm [&_svg]:size-4",
        type === "folder" ? "bg-de-brand-soft text-de-brand-ink" : "bg-de-surface-sunken text-de-ink-muted"
      )}
    >
      <Icon strokeWidth={1.75} />
    </span>
  );
}

/** Where the item came from, in words. */
function origin(item: TrashItem) {
  if (item.type === "version") {
    const version = item.versionNumber ? `Versão ${item.versionNumber}` : "Versão";
    return `${version} de ${item.documentName ?? "um documento"}`;
  }
  if (item.type === "document") return item.path ? `Estava em ${item.path}` : "Estava em Todos os documentos";
  return "Pasta";
}

function Expiry({ days }: { days: number }) {
  const tone: BadgeTone = days <= 3 ? "danger" : days <= 7 ? "warning" : "neutral";
  const label = days <= 0 ? "Hoje" : days === 1 ? "Amanhã" : `Em ${days} dias`;
  return <Badge tone={tone}>{label}</Badge>;
}

function deletedLabel(item: TrashItem, locale: DateFnsLocale) {
  return formatDistanceToNow(new Date(item.deletedAt), { addSuffix: true, locale });
}

function ItemActions({
  item,
  onRestore,
  onDelete,
  restoring,
}: {
  item: TrashItem;
  onRestore: (item: TrashItem) => void;
  onDelete: (item: TrashItem) => void;
  restoring: boolean;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <OrganizationPermissionGuard permission="documents.edit">
        <Button variant="ghost" size="sm" onClick={() => onRestore(item)} disabled={restoring}>
          <RotateCcw strokeWidth={1.75} aria-hidden="true" />
          Restaurar
        </Button>
      </OrganizationPermissionGuard>
      <OrganizationPermissionGuard permission="documents.delete">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Mais ações de ${item.name}`}
              className="grid size-8 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
            >
              <MoreHorizontal className="size-4" strokeWidth={1.75} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 font-de-sans">
            <DropdownMenuItem className="text-de-danger focus:text-de-danger" onClick={() => onDelete(item)}>
              <Trash2 className="mr-2 size-4" />
              Apagar agora
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </OrganizationPermissionGuard>
    </div>
  );
}

export function TrashList({ organizationId }: { organizationId: string }) {
  const dateLocale = useDateFnsLocale();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<Filter>("all");
  const [deleteItem, setDeleteItem] = useState<TrashItem | null>(null);
  const [measureRef, width] = useElementWidth<HTMLDivElement>();
  const asList = width > 0 && width < LIST_BELOW;

  const { data, isLoading, isError, refetch, isRefetching } = useTrashQuery({ organizationId, page, limit: PAGE_SIZE, type: filter });
  // Whole-trash count for the header and "Esvaziar"; same request when no filter is on.
  const { data: allData } = useTrashQuery({ organizationId, page: 1, limit: PAGE_SIZE, type: "all" });
  const total = allData?.total ?? 0;

  const restoreMutation = useRestoreItemMutation({ organizationId });
  const deleteMutation = usePermanentDeleteMutation({ organizationId });

  const restore = (item: TrashItem) => restoreMutation.mutate({ itemId: item.id, itemType: item.type });
  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;

  const changeFilter = (f: Filter) => {
    setFilter(f);
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold">Lixeira</h1>
          <p className="m-0 max-w-[62ch] text-de-ink-muted">
            O que é excluído fica aqui por {RETENTION_DAYS} dias e pode ser restaurado. Depois disso, é apagado de vez.
          </p>
        </div>
        <OrganizationPermissionGuard permission="documents.delete">
          <EmptyTrashDialog organizationId={organizationId} total={total} />
        </OrganizationPermissionGuard>
      </div>

      <div ref={measureRef} className="min-w-0">
      <Panel aria-label="Itens na lixeira">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-de-border px-4 py-3">
          <div role="group" aria-label="Filtrar por tipo" className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => changeFilter(f.id)}
                className={cn(
                  "inline-flex h-7 items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring",
                  filter === f.id
                    ? "border-de-brand bg-de-brand-soft text-de-brand-ink"
                    : "border-de-border text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          {!isLoading && data && (
            <p className="m-0 font-de-mono text-xs text-de-ink-muted">
              {data.total} {data.total === 1 ? "item" : "itens"}
            </p>
          )}
        </div>

        {/* Body */}
        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Carregando lixeira">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonLine key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title="Não foi possível carregar a lixeira" onRetry={refetch} retrying={isRefetching} />
        ) : items.length === 0 ? (
          <PanelEmpty icon={<Trash2 strokeWidth={1.75} />} title={filter === "all" ? "A lixeira está vazia" : "Nada deste tipo na lixeira"}>
            {filter === "all"
              ? `Documentos, pastas e versões excluídos aparecem aqui por ${RETENTION_DAYS} dias.`
              : "Escolha “Tudo” para ver os outros itens."}
          </PanelEmpty>
        ) : asList ? (
          <ul className="m-0 list-none p-0">
            {items.map((item) => (
              <li key={`${item.type}-${item.id}`} className="flex flex-col gap-2 border-t border-de-border px-4 py-3 first:border-t-0">
                <div className="flex items-start gap-3">
                  <TypeIcon type={item.type} />
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate font-medium">{item.name}</p>
                    <p className="m-0 truncate text-xs leading-4 text-de-ink-subtle">{origin(item)}</p>
                  </div>
                  <Expiry days={item.daysUntilPermanentDelete} />
                </div>
                <div className="flex items-center justify-between gap-2 pl-11">
                  <span className="truncate text-xs text-de-ink-muted">
                    Excluído {deletedLabel(item, dateLocale)} por {item.deletedBy.name}
                  </span>
                  <ItemActions item={item} onRestore={restore} onDelete={setDeleteItem} restoring={restoreMutation.isPending} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <table className="w-full table-fixed border-collapse text-sm">
            <thead className="bg-de-surface-sunken">
              <tr className="text-left text-[11px] leading-4 font-semibold tracking-[0.06em] whitespace-nowrap text-de-ink-muted uppercase">
                <th className="px-4 py-2.5">Item</th>
                <th className="w-[200px] px-4 py-2.5">Excluído</th>
                <th className="w-[130px] px-4 py-2.5">Apagado de vez</th>
                <th className="w-[164px] px-4 py-2.5">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={`${item.type}-${item.id}`} className="border-t border-de-border hover:bg-de-surface-hover">
                  <td className="h-14 px-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <TypeIcon type={item.type} />
                      <div className="min-w-0">
                        <p className="m-0 truncate font-medium" title={item.name}>
                          {item.name}
                        </p>
                        <p className="m-0 truncate text-xs leading-4 text-de-ink-subtle">{origin(item)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4">
                    <p className="m-0 truncate text-[13px]" title={format(new Date(item.deletedAt), "dd/MM/yyyy 'às' HH:mm")}>
                      {deletedLabel(item, dateLocale)}
                    </p>
                    <p className="m-0 truncate text-xs leading-4 text-de-ink-subtle">por {item.deletedBy.name}</p>
                  </td>
                  <td className="px-4">
                    <Expiry days={item.daysUntilPermanentDelete} />
                  </td>
                  <td className="pr-3">
                    <ItemActions item={item} onRestore={restore} onDelete={setDeleteItem} restoring={restoreMutation.isPending} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t border-de-border px-4 py-3">
            <span className="text-xs text-de-ink-muted tabular-nums">
              Página {page} de {totalPages}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                Anterior
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Próxima
              </Button>
            </div>
          </div>
        )}
      </Panel>
      </div>

      <p className="m-0 text-xs text-de-ink-subtle">
        Ao restaurar, o item volta para a pasta de origem. Se ela também tiver sido excluída, ele volta para Todos os
        documentos.
      </p>

      <AlertDialog open={!!deleteItem} onOpenChange={(open) => !open && setDeleteItem(null)}>
        <AlertDialogContent className="font-de-sans">
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar {deleteItem ? `“${deleteItem.name}”` : "este item"} de vez?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteItem?.type === "folder"
                ? "A pasta e tudo o que havia dentro dela serão apagados agora, sem esperar os 30 dias."
                : deleteItem?.type === "version"
                  ? "Esta versão será apagada agora, sem esperar os 30 dias. As outras versões do documento continuam."
                  : "O documento e todas as suas versões serão apagados agora, sem esperar os 30 dias."}{" "}
              Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteItem) deleteMutation.mutate({ itemId: deleteItem.id, itemType: deleteItem.type });
                setDeleteItem(null);
              }}
              className="bg-destructive hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
            >
              Apagar {deleteItem ? TYPE_NOUN[deleteItem.type] : "item"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

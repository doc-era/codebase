"use client";

import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useTrashQuery } from "@/hooks/api/documents/trash";
import {
  useRestoreItemMutation,
  usePermanentDeleteMutation,
} from "@/hooks/api/documents/trash";
import {
  MoreHorizontal,
  RotateCcw,
  Trash2,
  Search,
  FileText,
  Folder,
  History,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounce } from "@/hooks/use-debounce";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface TrashListProps {
  organizationId: string;
}

export function TrashList({ organizationId }: TrashListProps) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"all" | "document" | "folder" | "version">(
    "all"
  );
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _debouncedSearch = useDebounce(search, 500);
  // Note: debouncedSearch is kept for future search functionality
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [restoreItem, setRestoreItem] = useState<{
    id: string;
    type: "document" | "folder" | "version";
  } | null>(null);
  const [deleteItem, setDeleteItem] = useState<{
    id: string;
    type: "document" | "folder" | "version";
  } | null>(null);

  const { data, isLoading } = useTrashQuery({
    organizationId,
    page,
    limit: 20,
    type,
  });

  const restoreMutation = useRestoreItemMutation({ organizationId });
  const deleteMutation = usePermanentDeleteMutation({ organizationId });

  const handleRestore = (
    itemId: string,
    itemType: "document" | "folder" | "version"
  ) => {
    restoreMutation.mutate({ itemId, itemType });
    setRestoreItem(null);
  };

  const handlePermanentDelete = (
    itemId: string,
    itemType: "document" | "folder" | "version"
  ) => {
    deleteMutation.mutate({ itemId, itemType });
    setDeleteItem(null);
  };

  const getItemTypeLabelForDialog = (
    itemType: "document" | "folder" | "version"
  ) => {
    switch (itemType) {
      case "document":
        return "documento";
      case "folder":
        return "pasta";
      case "version":
        return "versão";
    }
  };

  const getItemIcon = (itemType: "document" | "folder" | "version") => {
    switch (itemType) {
      case "document":
        return <FileText className="h-4 w-4" />;
      case "folder":
        return <Folder className="h-4 w-4" />;
      case "version":
        return <History className="h-4 w-4" />;
    }
  };

  const getItemTypeLabel = (itemType: "document" | "folder" | "version") => {
    switch (itemType) {
      case "document":
        return "Documento";
      case "folder":
        return "Pasta";
      case "version":
        return "Versão";
    }
  };

  const getUrgencyColor = (days: number) => {
    if (days <= 3) return "destructive";
    if (days <= 7) return "secondary";
    return "default";
  };

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-col @[600px]:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar itens na lixeira..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            value={type}
            onValueChange={(value: "all" | "document" | "folder" | "version") =>
              setType(value)
            }
          >
            <SelectTrigger className="w-full @[600px]:w-[200px]">
              <SelectValue placeholder="Filtrar por tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="document">Documentos</SelectItem>
              <SelectItem value="folder">Pastas</SelectItem>
              <SelectItem value="version">Versões</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : data?.items && data.items.length > 0 ? (
          <>
            {/* Desktop Table View */}
            <div className="hidden @[768px]:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Excluído por</TableHead>
                    <TableHead>Excluído em</TableHead>
                    <TableHead>Expira em</TableHead>
                    <TableHead className="w-[70px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {getItemIcon(item.type)}
                          <div>
                            <div className="font-medium">{item.name}</div>
                            {item.path && (
                              <div className="text-sm text-muted-foreground">
                                {item.path}
                              </div>
                            )}
                            {item.documentName && (
                              <div className="text-sm text-muted-foreground">
                                {item.documentName}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {getItemTypeLabel(item.type)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.deletedBy.name}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDistanceToNow(new Date(item.deletedAt), {
                          addSuffix: true,
                          locale: ptBR,
                        })}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={getUrgencyColor(
                            item.daysUntilPermanentDelete
                          )}
                        >
                          {item.daysUntilPermanentDelete} dias
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => handleRestore(item.id, item.type)}
                            >
                              <RotateCcw className="mr-2 h-4 w-4" />
                              Restaurar
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                setDeleteItem({ id: item.id, type: item.type })
                              }
                              className="text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Excluir Permanentemente
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Card View */}
            <div className="@[768px]:hidden space-y-3">
              {data.items.map((item) => (
                <div key={item.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        {getItemIcon(item.type)}
                        <Badge variant="outline" className="text-xs">
                          {getItemTypeLabel(item.type)}
                        </Badge>
                      </div>
                      <h3 className="font-medium truncate">{item.name}</h3>
                      {item.path && (
                        <p className="text-sm text-muted-foreground">
                          {item.path}
                        </p>
                      )}
                      {item.documentName && (
                        <p className="text-sm text-muted-foreground">
                          {item.documentName}
                        </p>
                      )}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => handleRestore(item.id, item.type)}
                        >
                          <RotateCcw className="mr-2 h-4 w-4" />
                          Restaurar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            setDeleteItem({ id: item.id, type: item.type })
                          }
                          className="text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Excluir Permanentemente
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Excluído por:
                      </span>
                      <span>{item.deletedBy.name}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Excluído em:
                      </span>
                      <span>
                        {formatDistanceToNow(new Date(item.deletedAt), {
                          addSuffix: true,
                          locale: ptBR,
                        })}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Expira em:</span>
                      <Badge
                        variant={getUrgencyColor(item.daysUntilPermanentDelete)}
                      >
                        {item.daysUntilPermanentDelete} dias
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {data.totalPages > 1 && (
              <div className="flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4">
                <div className="text-sm text-muted-foreground hidden @[600px]:block">
                  Página {page} de {data.totalPages} ({data.total} total)
                </div>
                <div className="flex gap-2 justify-center @[600px]:justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    Anterior
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPage((p) => Math.min(data.totalPages, p + 1))
                    }
                    disabled={page === data.totalPages}
                  >
                    Próxima
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            {search || type !== "all"
              ? "Nenhum item encontrado na lixeira"
              : "A lixeira está vazia"}
          </div>
        )}
      </div>

      {/* Permanent Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deleteItem}
        onOpenChange={(open) => !open && setDeleteItem(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Permanentemente</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir permanentemente este{" "}
              {deleteItem ? getItemTypeLabelForDialog(deleteItem.type) : "item"}
              ? Esta ação não pode ser desfeita e o item será removido
              definitivamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                deleteItem &&
                handlePermanentDelete(deleteItem.id, deleteItem.type)
              }
              className="bg-destructive hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending
                ? "Excluindo..."
                : "Excluir Permanentemente"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  SortingState,
} from "@tanstack/react-table";
import { Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { useAdminPermissions } from "@/contexts/AdminPermissionsContext";
import { useAdminsListQuery } from "@/hooks/api/admin/admins/use-admins-list.query";
import { useDebounce } from "@/hooks/use-debounce";
import { createAdminColumns } from "@/components/admin/admins/admin-columns";
import { AdminFilters } from "@/components/admin/admins/admin-filters";
import { ChangePasswordDialog } from "@/components/admin/ChangePasswordDialog";
import { DeleteConfirmationDialog } from "@/components/admin/DeleteConfirmationDialog";
import { useDeleteAdminMutation } from "@/hooks/api/admin/admins/delete-admin.mutation";
import { PanelError } from "@/components/de";

type Admin = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export default function AdminsListPage() {
  const router = useRouter();
  const { hasPermission, isLoading: permissionsLoading } =
    useAdminPermissions();

  // Pagination & Filtering State
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [sorting, setSorting] = useState<SortingState>([
    { id: "createdAt", desc: true },
  ]);

  // Dialogs
  const [selectedAdmin, setSelectedAdmin] = useState<Admin | null>(null);
  const [changePasswordDialogOpen, setChangePasswordDialogOpen] =
    useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Debounce search
  const debouncedSearch = useDebounce(searchInput, 500);

  // Build query params
  const sortBy =
    sorting.length > 0
      ? sorting[0].id === "name"
        ? "firstName"
        : sorting[0].id
      : "createdAt";
  const sortOrder: "ASC" | "DESC" =
    sorting.length > 0 ? (sorting[0].desc ? "DESC" : "ASC") : "DESC";

  const queryParams = {
    page,
    limit: pageSize,
    search: debouncedSearch || undefined,
    sortBy,
    sortOrder,
    isActive:
      statusFilter === "active"
        ? true
        : statusFilter === "inactive"
          ? false
          : undefined,
  };

  const { data, isLoading: adminsLoading, isError, refetch, isRefetching } = useAdminsListQuery(queryParams);
  const deleteMutation = useDeleteAdminMutation();

  // Permission checks
  const canCreateAdmins = hasPermission("admins.create");
  const canEditAdmins = hasPermission("admins.edit");
  const canDeleteAdmins = hasPermission("admins.delete");

  useEffect(() => {
    if (!permissionsLoading && !hasPermission("admins.view")) {
      router.push("/admin/dashboard");
    }
  }, [permissionsLoading, hasPermission, router]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, pageSize]);

  // Table columns
  const columns = createAdminColumns({
    onViewDetails: (admin) =>
      router.push(`/admin/dashboard/admins/${admin.id}`),
    onChangePassword: canEditAdmins
      ? (admin) => {
          setSelectedAdmin(admin);
          setChangePasswordDialogOpen(true);
        }
      : undefined,
    onDelete: canDeleteAdmins
      ? (admin) => {
          setSelectedAdmin(admin);
          setDeleteDialogOpen(true);
        }
      : undefined,
    canEdit: canEditAdmins,
    canDelete: canDeleteAdmins,
  });

  const table = useReactTable({
    data: data?.data || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    pageCount: data?.pagination.totalPages || 0,
  });

  const handleClearFilters = () => {
    setSearchInput("");
    setStatusFilter("all");
  };

  const handleDelete = () => {
    if (selectedAdmin) {
      deleteMutation.mutate(selectedAdmin.id);
      setDeleteDialogOpen(false);
      setSelectedAdmin(null);
    }
  };

  if (permissionsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!hasPermission("admins.view")) {
    return null;
  }

  const pagination = data?.pagination;
  const totalAdmins = pagination?.total || 0;
  const startItem = totalAdmins > 0 ? (page - 1) * pageSize + 1 : 0;
  const endItem = Math.min(page * pageSize, totalAdmins);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Administradores</h1>
          <p className="text-muted-foreground mt-2">
            Gerencie administradores do sistema
          </p>
        </div>
        {canCreateAdmins && (
          <Button onClick={() => router.push("/admin/dashboard/admins/new")}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Administrador
          </Button>
        )}
      </div>

      {/* Filters */}
      <AdminFilters
        search={searchInput}
        onSearchChange={setSearchInput}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        onClearFilters={handleClearFilters}
      />

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {adminsLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center"
                    >
                      <div className="flex items-center justify-center">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : isError && !data ? (
                  <TableRow>
                    <TableCell colSpan={columns.length}>
                      <PanelError title="Não foi possível carregar os administradores" onRetry={refetch} retrying={isRefetching} />
                    </TableCell>
                  </TableRow>
                ) : table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      data-state={row.getIsSelected() && "selected"}
                      className="cursor-pointer"
                      onClick={() =>
                        router.push(
                          `/admin/dashboard/admins/${row.original.id}`
                        )
                      }
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell
                          key={cell.id}
                          onClick={(e) => {
                            // Prevent row click when clicking actions
                            if (cell.column.id === "actions") {
                              e.stopPropagation();
                            }
                          }}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center"
                    >
                      {debouncedSearch || statusFilter !== "all" ? (
                        <div>
                          <p className="text-muted-foreground">
                            Nenhum resultado encontrado.
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Tente ajustar os filtros.
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-muted-foreground">
                            Nenhum administrador cadastrado
                          </p>
                          {canCreateAdmins && (
                            <Button
                              variant="link"
                              onClick={() =>
                                router.push("/admin/dashboard/admins/new")
                              }
                              className="mt-2"
                            >
                              Criar primeiro administrador
                            </Button>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      {pagination && pagination.total > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-sm text-muted-foreground">
            Mostrando {startItem} a {endItem} de {totalAdmins} administradores
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                Itens por página:
              </span>
              <Select
                value={pageSize.toString()}
                onValueChange={(value) => setPageSize(Number(value))}
              >
                <SelectTrigger className="w-[70px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="text-sm font-medium px-2">
                Página {page} de {pagination.totalPages}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
                disabled={page === pagination.totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Dialog */}
      {selectedAdmin && (
        <ChangePasswordDialog
          open={changePasswordDialogOpen}
          onClose={() => {
            setChangePasswordDialogOpen(false);
            setSelectedAdmin(null);
          }}
          adminId={selectedAdmin.id}
          adminName={`${selectedAdmin.firstName} ${selectedAdmin.lastName}`}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {selectedAdmin && (
        <DeleteConfirmationDialog
          open={deleteDialogOpen}
          onClose={() => {
            setDeleteDialogOpen(false);
            setSelectedAdmin(null);
          }}
          onConfirm={handleDelete}
          title="Excluir Administrador"
          description={`Tem certeza que deseja excluir "${selectedAdmin.firstName} ${selectedAdmin.lastName}"? Esta ação não pode ser desfeita.`}
          isLoading={deleteMutation.isPending}
        />
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  SortingState,
} from "@tanstack/react-table";
import { Plus, Search, Shield } from "lucide-react";
import { Button, Panel, PanelEmpty, SkeletonLine } from "@/components/de";
import { PageHeader, Pagination, tdClass, thClass } from "@/components/customers/ui";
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
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando">
        <SkeletonLine className="h-16 w-full" />
        <SkeletonLine className="h-64 w-full" />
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
  const rows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title="Administradores"
        description="Gerencie administradores do sistema"
        actions={
          canCreateAdmins && (
            <Button variant="primary" onClick={() => router.push("/admin/dashboard/admins/new")}>
              <Plus strokeWidth={1.75} aria-hidden="true" />
              Novo Administrador
            </Button>
          )
        }
      />

      <Panel aria-label="Lista de administradores">
        <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
          <AdminFilters
            search={searchInput}
            onSearchChange={setSearchInput}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            onClearFilters={handleClearFilters}
          />
          {pagination && pagination.total > 0 && (
            <span className="ml-auto font-de-mono text-xs text-de-ink-muted">
              Mostrando {startItem} a {endItem} de {totalAdmins} administradores
            </span>
          )}
        </div>

        {adminsLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Carregando administradores">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonLine key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title="Não foi possível carregar os administradores" onRetry={refetch} retrying={isRefetching} />
        ) : rows.length === 0 ? (
          debouncedSearch || statusFilter !== "all" ? (
            <PanelEmpty icon={<Search strokeWidth={1.75} />} title="Nenhum resultado encontrado.">
              Tente ajustar os filtros.
            </PanelEmpty>
          ) : (
            <div className="flex flex-col items-center gap-3 pb-10">
              <PanelEmpty icon={<Shield strokeWidth={1.75} />} title="Nenhum administrador cadastrado" />
              {canCreateAdmins && (
                <Button size="sm" onClick={() => router.push("/admin/dashboard/admins/new")}>
                  <Plus strokeWidth={1.75} aria-hidden="true" />
                  Criar primeiro administrador
                </Button>
              )}
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th key={header.id} className={thClass}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="cursor-pointer hover:bg-de-surface-hover"
                    onClick={() => router.push(`/admin/dashboard/admins/${row.original.id}`)}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={tdClass}
                        onClick={(e) => {
                          // Prevent row click when clicking actions
                          if (cell.column.id === "actions") {
                            e.stopPropagation();
                          }
                        }}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.total > 0 && (
          <Pagination
            page={page}
            totalPages={pagination.totalPages}
            pageSize={pageSize}
            onPageChange={(p) => setPage(Math.min(pagination.totalPages, Math.max(1, p)))}
            onPageSizeChange={setPageSize}
          />
        )}
      </Panel>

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

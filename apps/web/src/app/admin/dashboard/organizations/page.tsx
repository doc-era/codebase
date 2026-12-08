"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  SortingState,
} from "@tanstack/react-table";
import { Building2 } from "lucide-react";
import { Panel, PanelEmpty, PanelError, SkeletonLine } from "@/components/de";
import { PageHeader, Pagination, tdClass, thClass } from "@/components/customers/ui";
import { useAdminPermissions } from "@/contexts/AdminPermissionsContext";
import { useOrganizationsListQuery } from "@/hooks/api/admin/organizations/use-organizations-list.query";
import { useDebounce } from "@/hooks/use-debounce";
import { createOrganizationColumns } from "@/components/admin/organizations/organization-columns";
import { OrganizationFilters } from "@/components/admin/organizations/organization-filters";

export default function OrganizationsListPage() {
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

  // Debounce search
  const debouncedSearch = useDebounce(searchInput, 500);

  // Build query params
  const sortBy =
    sorting.length > 0
      ? sorting[0].id === "name"
        ? "name"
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

  const { data, isLoading: organizationsLoading, isError, refetch, isRefetching } =
    useOrganizationsListQuery(queryParams);

  // Permission checks
  const canViewOrganizations = hasPermission("organizations.view");

  useEffect(() => {
    if (!permissionsLoading && !canViewOrganizations) {
      router.push("/admin/dashboard");
    }
  }, [permissionsLoading, canViewOrganizations, router]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, pageSize]);

  // Table columns
  const columns = createOrganizationColumns();

  const table = useReactTable({
    data: data?.data || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
  });

  const handleClearFilters = () => {
    setSearchInput("");
    setStatusFilter("all");
    setPage(1);
  };

  const organizations = data?.data || [];
  const pagination = data?.pagination;

  const startIndex = pagination
    ? (pagination.page - 1) * pagination.limit + 1
    : 0;
  const endIndex = pagination
    ? Math.min(pagination.page * pagination.limit, pagination.total)
    : 0;

  if (permissionsLoading) {
    return (
      <div className="flex flex-col gap-5" aria-busy="true" aria-label="Carregando">
        <SkeletonLine className="h-12 w-full max-w-[420px]" />
        <SkeletonLine className="h-64 w-full" />
      </div>
    );
  }

  if (!canViewOrganizations) {
    return null;
  }

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader title="Organizações" description="Gerencie todas as organizações do sistema" />

      <Panel aria-label="Lista de organizações">
        <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
          <OrganizationFilters
            search={searchInput}
            onSearchChange={setSearchInput}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            onClearFilters={handleClearFilters}
          />
          {pagination && pagination.total > 0 && (
            <span className="ml-auto font-de-mono text-xs text-de-ink-muted">
              Mostrando {startIndex}-{endIndex} de {pagination.total} resultados
            </span>
          )}
        </div>

        {organizationsLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Carregando organizações">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonLine key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title="Não foi possível carregar as organizações" onRetry={refetch} retrying={isRefetching} />
        ) : organizations.length === 0 ? (
          <PanelEmpty icon={<Building2 strokeWidth={1.75} />} title="Nenhuma organização encontrada" />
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
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-de-surface-hover">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className={tdClass}>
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
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        )}
      </Panel>
    </div>
  );
}

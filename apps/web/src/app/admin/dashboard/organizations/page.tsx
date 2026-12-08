"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  SortingState,
} from "@tanstack/react-table";
import { ChevronLeft, ChevronRight } from "lucide-react";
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
import { useOrganizationsListQuery } from "@/hooks/api/admin/organizations/use-organizations-list.query";
import { useDebounce } from "@/hooks/use-debounce";
import { createOrganizationColumns } from "@/components/admin/organizations/organization-columns";
import { OrganizationFilters } from "@/components/admin/organizations/organization-filters";
import { PanelError } from "@/components/de";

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
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!canViewOrganizations) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Organizações</h1>
        <p className="text-muted-foreground mt-2">
          Gerencie todas as organizações do sistema
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-6">
          <OrganizationFilters
            search={searchInput}
            onSearchChange={setSearchInput}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            onClearFilters={handleClearFilters}
          />
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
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
                {organizationsLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center"
                    >
                      <div className="flex items-center justify-center">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                        <span className="ml-2">Carregando organizações...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : isError && !data ? (
                  <TableRow>
                    <TableCell colSpan={columns.length}>
                      <PanelError title="Não foi possível carregar as organizações" onRetry={refetch} retrying={isRefetching} />
                    </TableCell>
                  </TableRow>
                ) : organizations.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center"
                    >
                      <div className="text-muted-foreground">
                        Nenhuma organização encontrada
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  organizations.map((organization) => (
                    <TableRow key={organization.id}>
                      {table
                        .getRowModel()
                        .rows.find((row) => row.original.id === organization.id)
                        ?.getVisibleCells()
                        .map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
                          </TableCell>
                        ))}
                    </TableRow>
                  ))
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
            Mostrando {startIndex}-{endIndex} de {pagination.total} resultados
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={pageSize.toString()}
              onValueChange={(value) => {
                setPageSize(Number(value));
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[100px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="25">25</SelectItem>
                <SelectItem value="50">50</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground px-2">
                Página {page} de {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page >= pagination.totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState, useMemo, use } from "react";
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
import { Input } from "@/components/ui/input";
import { useDebounce } from "@/hooks/use-debounce";
import { useServiceFlowsListQuery } from "@/hooks/api/service-flows/use-service-flows-list.query";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useOrganizationProduct } from "@/hooks/use-product";
import { ServiceFlow } from "@/hooks/api/service-flows/use-service-flows-list.query";
import { Row } from "@tanstack/react-table";

type Props = {
  params: Promise<{ orgId: string }>;
};

const columns = [
  {
    accessorKey: "name",
    header: "Nome",
  },
  {
    accessorKey: "description",
    header: "Descrição",
    cell: ({ row }: { row: Row<ServiceFlow> }) => {
      const description = row.getValue("description") as string | null;
      return (
        <span className="text-muted-foreground">{description || "-"}</span>
      );
    },
  },
  {
    accessorKey: "isActive",
    header: "Status",
    cell: ({ row }: { row: Row<ServiceFlow> }) => {
      const isActive = row.getValue("isActive") as boolean;
      return (
        <span
          className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
            isActive
              ? "bg-green-100 text-green-800"
              : "bg-gray-100 text-gray-800"
          }`}
        >
          {isActive ? "Ativo" : "Inativo"}
        </span>
      );
    },
  },
  {
    accessorKey: "createdAt",
    header: "Criado em",
    cell: ({ row }: { row: Row<ServiceFlow> }) => {
      const date = new Date(row.getValue("createdAt"));
      return date.toLocaleDateString("pt-BR");
    },
  },
];

export default function ServiceFlowsPage({ params }: Props) {
  const { orgId } = use(params);
  const router = useRouter();
  const { hasPermission } = useOrganization();
  const hasProduct = useOrganizationProduct(orgId);

  const hasCustomerProduct = useMemo(
    () => hasProduct("customer-management"),
    [hasProduct]
  );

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

  const { data, isLoading: serviceFlowsLoading } = useServiceFlowsListQuery(
    orgId,
    queryParams
  );

  // Permission checks
  const canCreateServiceFlows = hasPermission("service-flows.create");

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, pageSize]);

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
    pageCount: data?.pagination?.totalPages || 0,
  });

  const handleClearFilters = () => {
    setSearchInput("");
    setStatusFilter("all");
  };

  if (!hasCustomerProduct) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-muted-foreground">
            O produto Gestão de Clientes não está ativo para esta organização.
          </p>
        </div>
      </div>
    );
  }

  const pagination = data?.pagination;
  const totalServiceFlows = pagination?.total || 0;
  const startItem = totalServiceFlows > 0 ? (page - 1) * pageSize + 1 : 0;
  const endItem = Math.min(page * pageSize, totalServiceFlows);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Flows</h1>
          <p className="text-muted-foreground mt-2">
            Gerencie os fluxos de serviços prestados pela organização
          </p>
        </div>
        {canCreateServiceFlows && (
          <Button
            onClick={() =>
              router.push(`/dashboard/${orgId}/customers/service-flows/new`)
            }
          >
            <Plus className="mr-2 h-4 w-4" />
            Novo Fluxo
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Buscar por nome ou descrição..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(value: "all" | "active" | "inactive") =>
                setStatusFilter(value)
              }
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="active">Ativos</SelectItem>
                <SelectItem value="inactive">Inativos</SelectItem>
              </SelectContent>
            </Select>
            {(debouncedSearch || statusFilter !== "all") && (
              <Button variant="outline" onClick={handleClearFilters}>
                Limpar Filtros
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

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
                {serviceFlowsLoading ? (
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
                ) : table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      data-state={row.getIsSelected() && "selected"}
                      className="cursor-pointer"
                      onClick={() =>
                        router.push(
                          `/dashboard/${orgId}/customers/service-flows/${row.original.id}`
                        )
                      }
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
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
                            Nenhum fluxo de serviço cadastrado
                          </p>
                          {canCreateServiceFlows && (
                            <Button
                              variant="link"
                              onClick={() =>
                                router.push(
                                  `/dashboard/${orgId}/customers/service-flows/new`
                                )
                              }
                              className="mt-2"
                            >
                              Criar primeiro fluxo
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
            Mostrando {startItem} a {endItem} de {totalServiceFlows} fluxos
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
                Página {page} de {pagination?.totalPages || 1}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((p) => Math.min(pagination?.totalPages || 1, p + 1))
                }
                disabled={page === (pagination?.totalPages || 1)}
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

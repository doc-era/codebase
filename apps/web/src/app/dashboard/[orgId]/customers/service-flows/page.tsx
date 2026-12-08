"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  SortingState,
} from "@tanstack/react-table";
import { Briefcase, Plus, Search, X } from "lucide-react";
import { Button, Panel, PanelEmpty, PanelError, SkeletonLine } from "@/components/de";
import {
  ActiveBadge,
  iconButtonClass,
  linkClass,
  NativeSelect,
  CustomerProductFallback,
  PageHeader,
  Pagination,
  SearchField,
  tdClass,
  thClass,
} from "@/components/customers/ui";
import { useDebounce } from "@/hooks/use-debounce";
import { useServiceFlowsListQuery } from "@/hooks/api/service-flows/use-service-flows-list.query";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useOrganizationProducts } from "@/hooks/use-product";
import { ServiceFlow } from "@/hooks/api/service-flows/use-service-flows-list.query";
import { Row } from "@tanstack/react-table";

type Props = {
  params: Promise<{ orgId: string }>;
};

const columns = [
  {
    accessorKey: "name",
    header: "Serviço",
    cell: ({ row }: { row: Row<ServiceFlow> }) => (
      <div className="min-w-[240px] py-1">
        <button type="button" className={`${linkClass} text-left`}>
          {row.original.name}
        </button>
        <p className="m-0 text-xs leading-4 text-de-ink-subtle">{row.original.description || "Sem descrição"}</p>
      </div>
    ),
  },
  {
    accessorKey: "isActive",
    header: "Status",
    cell: ({ row }: { row: Row<ServiceFlow> }) => <ActiveBadge active={row.original.isActive} />,
  },
  {
    accessorKey: "createdAt",
    header: "Criado em",
    cell: ({ row }: { row: Row<ServiceFlow> }) => (
      <span className="text-de-ink-muted">{new Date(row.original.createdAt).toLocaleDateString("pt-BR")}</span>
    ),
  },
];

export default function ServiceFlowsPage({ params }: Props) {
  const { orgId } = use(params);
  const router = useRouter();
  const { hasPermission } = useOrganization();
  const {
    productStatus,
    refetch: retryProducts,
    isRefetching: isRetryingProducts,
  } = useOrganizationProducts(orgId);
  const customerProduct = productStatus("customer-management");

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

  const { data, isLoading: serviceFlowsLoading, isError, error, refetch, isRefetching } = useServiceFlowsListQuery(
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

  if (customerProduct !== "active") {
    return (
      <CustomerProductFallback status={customerProduct} onRetry={() => retryProducts()} retrying={isRetryingProducts} />
    );
  }

  const pagination = data?.pagination;
  const total = pagination?.total || 0;
  const rows = table.getRowModel().rows;
  const filtering = Boolean(debouncedSearch) || statusFilter !== "all";
  const create = () => router.push(`/dashboard/${orgId}/customers/service-flows/new`);

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title="Serviços"
        description="Os modelos de etapas que você contrata para cada cliente."
        actions={
          canCreateServiceFlows && (
            <Button variant="primary" onClick={create}>
              <Plus strokeWidth={1.75} aria-hidden="true" />
              Novo serviço
            </Button>
          )
        }
      />

      <Panel aria-label="Lista de serviços">
        <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            label="Buscar serviços"
            placeholder="Buscar por nome ou descrição"
          />
          <NativeSelect
            aria-label="Filtrar por status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
          >
            <option value="all">Status: todos</option>
            <option value="active">Ativos</option>
            <option value="inactive">Inativos</option>
          </NativeSelect>
          {filtering && (
            <button type="button" onClick={handleClearFilters} aria-label="Limpar filtros" className={iconButtonClass}>
              <X />
            </button>
          )}
          {!serviceFlowsLoading && !(isError && !data) && (
            <span className="ml-auto font-de-mono text-xs text-de-ink-muted">
              {total} {total === 1 ? "serviço" : "serviços"}
            </span>
          )}
        </div>

        {serviceFlowsLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Carregando serviços">
            {[0, 1, 2].map((i) => (
              <SkeletonLine key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title="Não foi possível carregar os serviços" error={error} onRetry={refetch} retrying={isRefetching} />
        ) : rows.length === 0 ? (
          filtering ? (
            <PanelEmpty icon={<Search strokeWidth={1.75} />} title="Nenhum serviço encontrado">
              Ajuste a busca ou o filtro de status.
            </PanelEmpty>
          ) : (
            <div className="flex flex-col items-center gap-3 pb-10">
              <PanelEmpty icon={<Briefcase strokeWidth={1.75} />} title="Nenhum serviço ainda">
                Monte as etapas de um serviço para contratá-lo para seus clientes.
              </PanelEmpty>
              {canCreateServiceFlows && (
                <Button size="sm" onClick={create}>
                  <Plus strokeWidth={1.75} aria-hidden="true" />
                  Criar o primeiro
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
                        {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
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
                    onClick={() => router.push(`/dashboard/${orgId}/customers/service-flows/${row.original.id}`)}
                  >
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

        {total > 0 && (
          <Pagination
            page={page}
            totalPages={pagination?.totalPages || 1}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        )}
      </Panel>
    </div>
  );
}

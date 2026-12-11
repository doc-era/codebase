"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import { LocalizedDate } from "@/components/i18n/LocalizedDate";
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

const createColumns = (t: Translate) => [
  {
    accessorKey: "name",
    header: t("customers.serviceFlows.list.columns.name"),
    cell: ({ row }: { row: Row<ServiceFlow> }) => (
      <div className="min-w-[240px] py-1">
        <button type="button" className={`${linkClass} text-left`}>
          {row.original.name}
        </button>
        <p className="m-0 text-xs leading-4 text-de-ink-subtle">{row.original.description || t("customers.serviceFlows.list.noDescription")}</p>
      </div>
    ),
  },
  {
    accessorKey: "isActive",
    header: t("customers.columns.status"),
    cell: ({ row }: { row: Row<ServiceFlow> }) => <ActiveBadge active={row.original.isActive} />,
  },
  {
    accessorKey: "createdAt",
    header: t("customers.columns.createdAt"),
    cell: ({ row }: { row: Row<ServiceFlow> }) => (
      <span className="text-de-ink-muted"><LocalizedDate value={row.original.createdAt} /></span>
    ),
  },
];

export default function ServiceFlowsPage({ params }: Props) {
  const { orgId } = use(params);
  const t = useTranslations();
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
    columns: createColumns(t),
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
        title={t("customers.serviceFlows.list.title")}
        description={t("customers.serviceFlows.list.description")}
        actions={
          canCreateServiceFlows && (
            <Button variant="primary" onClick={create}>
              <Plus strokeWidth={1.75} aria-hidden="true" />
              {t("customers.serviceFlows.list.new")}
            </Button>
          )
        }
      />

      <Panel aria-label={t("customers.serviceFlows.list.panelAria")}>
        <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            label={t("customers.serviceFlows.list.searchLabel")}
            placeholder={t("customers.serviceFlows.list.searchPlaceholder")}
          />
          <NativeSelect
            aria-label={t("customers.filters.statusAria")}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
          >
            <option value="all">{t("customers.filters.statusAll")}</option>
            <option value="active">{t("customers.filters.active")}</option>
            <option value="inactive">{t("customers.filters.inactive")}</option>
          </NativeSelect>
          {filtering && (
            <button type="button" onClick={handleClearFilters} aria-label={t("customers.filters.clear")} className={iconButtonClass}>
              <X />
            </button>
          )}
          {!serviceFlowsLoading && !(isError && !data) && (
            <span className="ml-auto font-de-mono text-xs text-de-ink-muted">
              {t("customers.serviceFlows.list.count", { count: total })}
            </span>
          )}
        </div>

        {serviceFlowsLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label={t("customers.serviceFlows.list.loadingAria")}>
            {[0, 1, 2].map((i) => (
              <SkeletonLine key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title={t("customers.serviceFlows.list.loadError")} error={error} onRetry={refetch} retrying={isRefetching} />
        ) : rows.length === 0 ? (
          filtering ? (
            <PanelEmpty icon={<Search strokeWidth={1.75} />} title={t("customers.serviceFlows.list.noResults")}>
              {t("customers.serviceFlows.list.noResultsHint")}
            </PanelEmpty>
          ) : (
            <PanelEmpty
              icon={<Briefcase strokeWidth={1.75} />}
              title={t("customers.serviceFlows.list.empty")}
              action={
                canCreateServiceFlows && (
                  <Button size="sm" onClick={create}>
                    <Plus strokeWidth={1.75} aria-hidden="true" />
                    {t("customers.serviceFlows.list.emptyAction")}
                  </Button>
                )
              }
            >
              {t("customers.serviceFlows.list.emptyHint")}
            </PanelEmpty>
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

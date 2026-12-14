"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  SortingState,
} from "@tanstack/react-table";
import { Plus, Search, UserRound } from "lucide-react";
import { Button, Panel, PanelEmpty, PanelError, SkeletonLine } from "@/components/de";
import { CustomerProductFallback, PageHeader, Pagination, tdClass, thClass } from "@/components/customers/ui";
import { useDebounce } from "@/hooks/use-debounce";
import { createCustomerColumns } from "@/components/customers/customer-columns";
import { CustomerFilters } from "@/components/customers/customer-filters";
import { useCustomersListQuery } from "@/hooks/api/customers/use-customers-list.query";
import { useDeleteCustomerMutation } from "@/hooks/api/customers/use-delete-customer.mutation";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useOrganizationProducts } from "@/hooks/use-product";
import { DeleteCustomerDialog } from "@/components/customers/DeleteCustomerDialog";
import { CreateCustomerDialog } from "@/components/customers/CreateCustomerDialog";
import { Customer } from "@/hooks/api/customers/use-customers-list.query";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function CustomersPage({ params }: Props) {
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

  // Dialogs
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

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

  const { data, isLoading: customersLoading, isError, error, refetch, isRefetching } = useCustomersListQuery(
    orgId,
    queryParams
  );
  const deleteMutation = useDeleteCustomerMutation({ organizationId: orgId });

  // Permission checks
  const canCreateCustomers = hasPermission("customers.create");
  const canDeleteCustomers = hasPermission("customers.delete");

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, pageSize]);

  // Table columns
  const columns = createCustomerColumns(t, {
    onViewDetails: (customer) =>
      router.push(`/dashboard/${orgId}/customers/${customer.id}`),
    onDelete: canDeleteCustomers
      ? (customer) => {
          setSelectedCustomer(customer);
          setDeleteDialogOpen(true);
        }
      : undefined,
    canDelete: canDeleteCustomers,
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
    pageCount: data?.pagination?.totalPages || 0,
  });

  const handleClearFilters = () => {
    setSearchInput("");
    setStatusFilter("all");
  };

  const handleDelete = () => {
    if (selectedCustomer) {
      deleteMutation.mutate(selectedCustomer.id);
      setDeleteDialogOpen(false);
      setSelectedCustomer(null);
    }
  };

  if (customerProduct !== "active") {
    return (
      <CustomerProductFallback status={customerProduct} onRetry={() => retryProducts()} retrying={isRetryingProducts} />
    );
  }

  const pagination = data?.pagination;
  const totalCustomers = pagination?.total || 0;
  const rows = table.getRowModel().rows;
  const filtering = Boolean(debouncedSearch) || statusFilter !== "all";

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title={t("customers.list.title")}
        description={t("customers.list.description")}
        actions={
          canCreateCustomers && (
            <Button variant="primary" onClick={() => setCreateDialogOpen(true)}>
              <Plus strokeWidth={1.75} aria-hidden="true" />
              {t("customers.list.new")}
            </Button>
          )
        }
      />

      <Panel aria-label={t("customers.list.panelAria")}>
        <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
          <CustomerFilters
            search={searchInput}
            onSearchChange={setSearchInput}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            onClearFilters={handleClearFilters}
          />
          {!customersLoading && !(isError && !data) && (
            <span className="ml-auto font-de-mono text-xs text-de-ink-muted">
              {t("customers.list.count", { count: totalCustomers })}
            </span>
          )}
        </div>

        {customersLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label={t("customers.list.loadingAria")}>
            {[0, 1, 2, 3].map((i) => (
              <SkeletonLine key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title={t("customers.list.loadError")} error={error} onRetry={refetch} retrying={isRefetching} />
        ) : rows.length === 0 ? (
          filtering ? (
            <PanelEmpty icon={<Search strokeWidth={1.75} />} title={t("customers.list.noResults")}>
              {t("customers.list.noResultsHint")}
            </PanelEmpty>
          ) : (
            <PanelEmpty
              icon={<UserRound strokeWidth={1.75} />}
              title={t("customers.list.empty")}
              action={
                canCreateCustomers && (
                  <Button size="sm" onClick={() => setCreateDialogOpen(true)}>
                    <Plus strokeWidth={1.75} aria-hidden="true" />
                    {t("customers.list.emptyAction")}
                  </Button>
                )
              }
            >
              {t("customers.list.emptyHint")}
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
                    onClick={(e) => {
                      // The row's own links and menu are left alone
                      if ((e.target as HTMLElement).closest("a, button, [role='menuitem']")) return;
                      router.push(`/dashboard/${orgId}/customers/${row.original.id}`);
                    }}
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

        {totalCustomers > 0 && (
          <Pagination
            page={page}
            totalPages={pagination?.totalPages || 1}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        )}
      </Panel>

      {/* Create Customer Dialog */}
      <CreateCustomerDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        organizationId={orgId}
      />

      {/* Delete Confirmation Dialog */}
      {selectedCustomer && (
        <DeleteCustomerDialog
          open={deleteDialogOpen}
          onClose={() => {
            setDeleteDialogOpen(false);
            setSelectedCustomer(null);
          }}
          onConfirm={handleDelete}
          customerName={selectedCustomer.name}
          isLoading={deleteMutation.isPending}
        />
      )}
    </div>
  );
}

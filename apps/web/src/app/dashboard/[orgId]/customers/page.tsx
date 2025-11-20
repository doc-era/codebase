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
import { useDebounce } from "@/hooks/use-debounce";
import { createCustomerColumns } from "@/components/customers/customer-columns";
import { CustomerFilters } from "@/components/customers/customer-filters";
import { useCustomersListQuery } from "@/hooks/api/customers/use-customers-list.query";
import { useDeleteCustomerMutation } from "@/hooks/api/customers/use-delete-customer.mutation";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useOrganizationProduct } from "@/hooks/use-product";
import { DeleteCustomerDialog } from "@/components/customers/DeleteCustomerDialog";
import { CreateCustomerDialog } from "@/components/customers/CreateCustomerDialog";
import { Customer } from "@/hooks/api/customers/use-customers-list.query";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function CustomersPage({ params }: Props) {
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

  const { data, isLoading: customersLoading } = useCustomersListQuery(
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
  const columns = createCustomerColumns({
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
  const totalCustomers = pagination?.total || 0;
  const startItem = totalCustomers > 0 ? (page - 1) * pageSize + 1 : 0;
  const endItem = Math.min(page * pageSize, totalCustomers);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Clientes</h1>
          <p className="text-muted-foreground mt-2">
            Gerencie seus clientes e informações relacionadas
          </p>
        </div>
        {canCreateCustomers && (
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Cliente
          </Button>
        )}
      </div>

      {/* Filters */}
      <CustomerFilters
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
                {customersLoading ? (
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
                          `/dashboard/${orgId}/customers/${row.original.id}`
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
                            Nenhum cliente cadastrado
                          </p>
                          {canCreateCustomers && (
                            <Button
                              variant="link"
                              onClick={() => setCreateDialogOpen(true)}
                              className="mt-2"
                            >
                              Criar primeiro cliente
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
            Mostrando {startItem} a {endItem} de {totalCustomers} clientes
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

"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, buttonClass, Panel, PanelError, SkeletonLine } from "@/components/de";
import { NativeSelect, PageHeader, SearchField } from "@/components/customers/ui";
import { Pager } from "@/components/signatures/SignaturesShell";
import { Plus, Search } from "lucide-react";
import { useListProductsQuery } from "@/hooks/api/admin/products/use-list-products.query";
import { useDeleteProductMutation } from "@/hooks/api/admin/products/use-delete-product.mutation";
import { ProductsTable } from "@/components/admin/products/ProductsTable";
import { DeleteProductDialog } from "@/components/admin/products/DeleteProductDialog";
import { StripeSyncCard } from "@/components/admin/stripe/StripeSyncCard";
import { Product } from "@/types/product";

export default function ProductsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [isAvailable, setIsAvailable] = useState<string>("all");
  const [searchInput, setSearchInput] = useState("");

  const { data, isLoading, isError, refetch, isRefetching } = useListProductsQuery({
    page,
    limit: 10,
    search,
    isAvailable: isAvailable === "all" ? undefined : isAvailable === "true",
  });

  const deleteMutation = useDeleteProductMutation();
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  const handleSearch = () => {
    setSearch(searchInput);
    setPage(1);
  };

  const handleDelete = () => {
    if (productToDelete) {
      deleteMutation.mutate(productToDelete.id, {
        onSuccess: () => {
          setProductToDelete(null);
        },
      });
    }
  };

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title="Produtos"
        description="Gerencie os produtos disponíveis no sistema"
        actions={
          <Link href="/admin/dashboard/products/new" className={buttonClass({ variant: "primary" })}>
            <Plus strokeWidth={1.75} aria-hidden="true" />
            Novo Produto
          </Link>
        }
      />

      {/* Stripe Sync */}
      <StripeSyncCard />

      <Panel aria-label="Lista de produtos">
        <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
          <form
            role="search"
            className="flex min-w-[200px] flex-[1_1_240px] items-center gap-2 sm:max-w-[420px]"
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch();
            }}
          >
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              label="Buscar produtos"
              placeholder="Buscar por nome, descrição ou slug..."
            />
            <Button type="submit" size="sm" aria-label="Buscar">
              <Search aria-hidden="true" />
            </Button>
          </form>
          <NativeSelect
            aria-label="Filtrar por disponibilidade"
            value={isAvailable}
            onChange={(e) => setIsAvailable(e.target.value)}
          >
            <option value="all">Todos</option>
            <option value="true">Disponíveis</option>
            <option value="false">Indisponíveis</option>
          </NativeSelect>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Carregando produtos">
            {[0, 1, 2].map((i) => (
              <SkeletonLine key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title="Não foi possível carregar os produtos" onRetry={refetch} retrying={isRefetching} />
        ) : (
          <>
            <ProductsTable products={data?.products || []} onDelete={setProductToDelete} />
            {data && (
              <Pager
                page={page}
                totalPages={data.pagination.totalPages}
                onPage={(p) => setPage(Math.min(data.pagination.totalPages, Math.max(1, p)))}
              />
            )}
          </>
        )}
      </Panel>

      <DeleteProductDialog
        product={productToDelete}
        open={!!productToDelete}
        onOpenChange={(open) => !open && setProductToDelete(null)}
        onConfirm={handleDelete}
        isDeleting={deleteMutation.isPending}
      />
    </div>
  );
}

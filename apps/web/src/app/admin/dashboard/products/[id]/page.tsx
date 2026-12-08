"use client";

import { useRouter } from "next/navigation";
import { useGetProductQuery } from "@/hooks/api/admin/products/use-get-product.query";
import { useUpdateProductMutation } from "@/hooks/api/admin/products/use-update-product.mutation";
import { ProductForm } from "@/components/admin/products/ProductForm";
import { Panel, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { PageHeader } from "@/components/customers/ui";
import { use } from "react";

const PRODUCTS_CRUMB = { label: "Produtos", href: "/admin/dashboard/products" };

export default function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const { id } = use(params);
  const { data, isLoading, isError, refetch, isRefetching } = useGetProductQuery(id);
  const updateMutation = useUpdateProductMutation();

  const handleSubmit = (formData: {
    name: string;
    description: string;
    slug: string;
    price: number;
    currency: string;
    isAvailable: boolean;
  }) => {
    updateMutation.mutate({
      id,
      data: formData,
    });
  };

  const handleCancel = () => {
    router.push("/admin/dashboard/products");
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-5" aria-busy="true" aria-label="Carregando produto">
        <SkeletonLine className="h-14 w-full max-w-[420px]" />
        <SkeletonLine className="h-80 w-full" />
      </div>
    );
  }

  if (!data?.product) {
    return (
      <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
        <PageHeader
          title={isError ? "Produto" : "Produto não encontrado"}
          crumbs={[PRODUCTS_CRUMB, { label: isError ? "Produto" : "Não encontrado" }]}
        />
        {isError && (
          <Panel>
            <PanelError title="Não foi possível carregar o produto" onRetry={refetch} retrying={isRefetching} />
          </Panel>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title="Editar Produto"
        description={data.product.name}
        crumbs={[PRODUCTS_CRUMB, { label: data.product.name }]}
      />

      <Panel aria-label="Informações do Produto">
        <PanelHeader title="Informações do Produto" />
        <ProductForm
          product={data.product}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
          isSubmitting={updateMutation.isPending}
        />
      </Panel>
    </div>
  );
}

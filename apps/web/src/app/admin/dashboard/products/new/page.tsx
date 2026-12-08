"use client";

import { useRouter } from "next/navigation";
import { useCreateProductMutation } from "@/hooks/api/admin/products/use-create-product.mutation";
import { ProductForm } from "@/components/admin/products/ProductForm";
import { Panel, PanelHeader } from "@/components/de";
import { PageHeader } from "@/components/customers/ui";

export default function NewProductPage() {
  const router = useRouter();
  const createMutation = useCreateProductMutation();

  const handleSubmit = (data: {
    name: string;
    description: string;
    slug: string;
    price: number;
    currency: string;
    isAvailable: boolean;
  }) => {
    createMutation.mutate(data);
  };

  const handleCancel = () => {
    router.push("/admin/dashboard/products");
  };

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title="Novo Produto"
        description="Crie um novo produto no sistema"
        crumbs={[{ label: "Produtos", href: "/admin/dashboard/products" }, { label: "Novo Produto" }]}
      />

      <Panel aria-label="Informações do Produto">
        <PanelHeader title="Informações do Produto" />
        <ProductForm onSubmit={handleSubmit} onCancel={handleCancel} isSubmitting={createMutation.isPending} />
      </Panel>
    </div>
  );
}

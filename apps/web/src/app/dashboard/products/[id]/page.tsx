"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useGetProduct } from "@/hooks/api/products/get-product.query";
import { ProductHeader } from "@/components/dashboard/product-header";
import { ProductDetailTabs } from "@/components/dashboard/product-detail-tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ArrowLeft, AlertCircle } from "lucide-react";

interface ProductPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function ProductPage({ params }: ProductPageProps) {
  const router = useRouter();
  const { id } = use(params) as { id: string };
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const { data: product, isLoading, error } = useGetProduct(id);

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem("accessToken");
    const userData = localStorage.getItem("user");

    if (!token || !userData) {
      router.push("/auth/login");
      return;
    }

    setIsAuthenticated(true);
  }, [router]);

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4 md:space-y-6 p-4 md:p-6">
        <div className="space-y-4">
          {/* Loading skeleton for breadcrumb */}
          <div className="h-4 bg-muted rounded w-1/3 animate-pulse" />

          {/* Loading skeleton for header */}
          <div className="space-y-2">
            <div className="h-8 bg-muted rounded w-3/4 animate-pulse" />
            <div className="h-4 bg-muted rounded w-1/2 animate-pulse" />
          </div>
        </div>

        {/* Loading skeleton for tabs */}
        <div className="space-y-4">
          <div className="h-10 bg-muted rounded animate-pulse" />
          <div className="h-64 bg-muted rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    const isNotFound = error?.response?.status === 404;
    const isForbidden = error?.response?.status === 403;

    return (
      <div className="space-y-4 md:space-y-6 p-4 md:p-6">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar
          </Button>
        </div>

        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {isNotFound && "Produto não encontrado."}
            {isForbidden && "Você não tem permissão para acessar este produto."}
            {!isNotFound &&
              !isForbidden &&
              "Erro ao carregar o produto. Tente novamente."}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="space-y-4 md:space-y-6 p-4 md:p-6">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Nenhum dado do produto encontrado.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6">
      <ProductHeader product={product} />
      <ProductDetailTabs product={product} />
    </div>
  );
}

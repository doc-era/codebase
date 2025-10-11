"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { ProductsGrid } from "@/components/dashboard/products-grid";
import { AddProductDialog } from "@/components/dashboard/add-product-dialog";

type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
};

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const router = useRouter();

  const handleProductCreated = (product: { id: string }) => {
    router.push(`/dashboard/products/${product.id}`);
  };

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem("accessToken");
    const userData = localStorage.getItem("user");

    if (!token || !userData) {
      router.push("/auth/login");
      return;
    }

    setUser(JSON.parse(userData));
  }, [router]);

  if (!user) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6">
      {/* Header - Mobile First */}
      <div className="flex flex-col space-y-4 md:flex-row md:items-center md:justify-between md:space-y-0">
        <div>
          <h1 className="text-xl md:text-3xl font-bold tracking-tight">
            Produtos
          </h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Gerencie seus produtos do Shopee
          </p>
        </div>

        <Button
          onClick={() => setIsAddDialogOpen(true)}
          className="w-full sm:w-auto h-11"
        >
          <Plus className="mr-2 h-4 w-4" />
          Adicionar Produto
        </Button>
      </div>

      {/* Products Grid with Infinite Scroll */}
      <ProductsGrid onAddProduct={() => setIsAddDialogOpen(true)} />

      {/* Add Product Dialog */}
      <AddProductDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        onSuccess={handleProductCreated}
      />
    </div>
  );
}

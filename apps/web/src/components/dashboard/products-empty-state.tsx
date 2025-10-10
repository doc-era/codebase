"use client";

import { Button } from "@/components/ui/button";
import { Package, Plus } from "lucide-react";

interface ProductsEmptyStateProps {
  onAddProduct: () => void;
}

export function ProductsEmptyState({ onAddProduct }: ProductsEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center space-y-6 py-12 px-4">
      {/* Icon */}
      <div className="w-16 h-16 md:w-20 md:h-20 bg-muted rounded-full flex items-center justify-center">
        <Package className="w-8 h-8 md:w-10 md:h-10 text-muted-foreground" />
      </div>

      {/* Content */}
      <div className="space-y-3 max-w-sm">
        <h3 className="text-xl md:text-2xl font-semibold tracking-tight">
          Nenhum produto adicionado
        </h3>
        <p className="text-sm md:text-base text-muted-foreground leading-relaxed">
          Adicione produtos do Shopee para começar a gerenciar seus itens e
          acompanhar preços
        </p>
      </div>

      {/* Action Button */}
      <Button
        onClick={onAddProduct}
        size="lg"
        className="w-full sm:w-auto h-11 px-6"
      >
        <Plus className="mr-2 h-4 w-4" />
        Adicionar Produto
      </Button>
    </div>
  );
}

"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Loader2 } from "lucide-react";
import { useCreateProduct } from "@/hooks/api/products/create-product.mutation";

interface AddProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (product: { id: string }) => void;
}

export function AddProductDialog({
  open,
  onOpenChange,
  onSuccess,
}: AddProductDialogProps) {
  const [shopeeUrl, setShopeeUrl] = useState("");
  const createProduct = useCreateProduct();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!shopeeUrl.trim()) {
      return;
    }

    try {
      const product = await createProduct.mutateAsync({
        shopeeUrl: shopeeUrl.trim(),
      });
      setShopeeUrl("");
      onOpenChange(false);
      onSuccess?.(product);
    } catch {
      // Error is handled by the mutation hook
    }
  };

  const handleCancel = () => {
    setShopeeUrl("");
    onOpenChange(false);
  };

  const isValidUrl =
    shopeeUrl.trim().length > 0 && shopeeUrl.includes("shopee");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-full sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl md:text-2xl">
            Adicionar Produto
          </DialogTitle>
          <DialogDescription className="text-sm md:text-base">
            Cole a URL do produto do Shopee para adicioná-lo à sua lista
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="shopee-url" className="text-sm md:text-base">
              URL do produto
            </Label>
            <Textarea
              id="shopee-url"
              placeholder="https://shopee.com.br/produto-i.123456.789012"
              value={shopeeUrl}
              onChange={(e) => setShopeeUrl(e.target.value)}
              className="min-h-[100px] text-base resize-none"
              disabled={createProduct.isPending}
            />
            <p className="text-xs md:text-sm text-muted-foreground">
              Exemplo:
              https://shopee.com.br/Massageador-Elétrico-i.874603044.23511983921
            </p>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={createProduct.isPending}
              className="w-full sm:w-auto h-11"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={!isValidUrl || createProduct.isPending}
              className="w-full sm:w-auto h-11"
            >
              {createProduct.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adicionando...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Adicionar Produto
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

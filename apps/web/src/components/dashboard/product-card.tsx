"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Eye, Trash2 } from "lucide-react";
import { useDeleteProduct } from "@/hooks/api/products/delete-product.mutation";
import { ProductListItem } from "@/hooks/api/products/get-products-infinite.query";

interface ProductCardProps {
  product: ProductListItem;
}

export function ProductCard({ product }: ProductCardProps) {
  const router = useRouter();
  const deleteProduct = useDeleteProduct();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const primaryImage = product.primaryImage;

  const imageUrl = primaryImage?.url || "/placeholder-product.png";

  const formatPriceDisplay = (priceMin: number, priceMax: number) => {
    const formatter = new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

    if (priceMin === priceMax) {
      return formatter.format(priceMin);
    }

    return `${formatter.format(priceMin)} - ${formatter.format(priceMax)}`;
  };

  const handleViewDetails = () => {
    router.push(`/dashboard/products/${product.id}`);
  };

  const handleDelete = () => {
    deleteProduct.mutate(product.id);
    setShowDeleteDialog(false);
  };

  const handleCardClick = (e: React.MouseEvent) => {
    // Don't navigate if clicking on buttons
    if ((e.target as HTMLElement).closest("button")) {
      return;
    }
    handleViewDetails();
  };

  return (
    <>
      <Card
        className="overflow-hidden cursor-pointer transition-all hover:shadow-lg hover:scale-[1.02] group"
        onClick={handleCardClick}
      >
        {/* Image */}
        <CardHeader className="p-0">
          <AspectRatio ratio={16 / 9} className="overflow-hidden bg-muted">
            <Image
              src={imageUrl}
              alt={product.productName}
              fill
              className="object-contain transition-transform group-hover:scale-105"
              sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
              loading="lazy"
            />
          </AspectRatio>
        </CardHeader>

        <CardContent className="p-4 space-y-3">
          {/* Title */}
          <h3 className="font-semibold text-base leading-tight line-clamp-2 min-h-[2.5rem]">
            {product.productName}
          </h3>

          {/* Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="text-xs font-mono">
              ID: {product.shopeeItemId}
            </Badge>
          </div>

          {/* Price */}
          <div>
            <p className="text-2xl font-bold text-green-600">
              {formatPriceDisplay(product.priceMin, product.priceMax)}
            </p>
          </div>
        </CardContent>

        <CardFooter className="p-4 pt-0 gap-2">
          <Button
            variant="default"
            size="sm"
            className="flex-1"
            onClick={handleViewDetails}
          >
            <Eye className="mr-2 h-4 w-4" />
            Ver Detalhes
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setShowDeleteDialog(true);
            }}
            disabled={deleteProduct.isPending}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </CardFooter>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Produto</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir &quot;{product.productName}&quot;?
              Esta ação não pode ser desfeita e todos os arquivos associados
              serão removidos permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteProduct.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteProduct.isPending ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

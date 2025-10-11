"use client";

import { useState } from "react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExternalLink, Download, Star } from "lucide-react";
import { ProductFile } from "@/hooks/api/products/get-product.query";

interface ProductImageGalleryProps {
  files: ProductFile[];
}

export function ProductImageGallery({ files }: ProductImageGalleryProps) {
  const [selectedImage, setSelectedImage] = useState<ProductFile | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const primaryImage = files.find((file) => file.isPrimary);
  const otherImages = files.filter((file) => !file.isPrimary);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const handleImageClick = (file: ProductFile) => {
    setSelectedImage(file);
    setIsDialogOpen(true);
  };

  const handleDownload = (file: ProductFile) => {
    const link = document.createElement("a");
    link.href = file.url;
    link.download = file.originalFilename || `product-image-${file.id}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (files.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 border-2 border-dashed border-muted-foreground/25 rounded-lg">
        <p className="text-muted-foreground">Nenhuma imagem disponível</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Primary Image */}
        {primaryImage && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold">Imagem Principal</h3>
              <Badge variant="secondary" className="flex items-center gap-1">
                <Star className="h-3 w-3" />
                Principal
              </Badge>
            </div>
            <div className="relative group">
              <AspectRatio
                ratio={16 / 9}
                className="overflow-hidden rounded-lg"
              >
                <Image
                  src={primaryImage.url}
                  alt={
                    primaryImage.originalFilename ||
                    "Imagem principal do produto"
                  }
                  fill
                  className="object-contain cursor-pointer transition-transform group-hover:scale-105"
                  onClick={() => handleImageClick(primaryImage)}
                />
              </AspectRatio>
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors rounded-lg" />
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleDownload(primaryImage)}
                >
                  <Download className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="text-sm text-muted-foreground">
              <p>
                {primaryImage.originalFilename && (
                  <span>Arquivo: {primaryImage.originalFilename}</span>
                )}
              </p>
              <p>
                {formatFileSize(primaryImage.size)} • {primaryImage.mimeType}
              </p>
            </div>
          </div>
        )}

        {/* Other Images */}
        {otherImages.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">
              Outras Imagens ({otherImages.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {otherImages.map((file) => (
                <div key={file.id} className="relative group">
                  <AspectRatio ratio={1} className="overflow-hidden rounded-lg">
                    <Image
                      src={file.url}
                      alt={
                        file.originalFilename || `Imagem ${file.fileOrder + 1}`
                      }
                      fill
                      className="object-contain cursor-pointer transition-transform group-hover:scale-105"
                      onClick={() => handleImageClick(file)}
                    />
                  </AspectRatio>
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors rounded-lg" />
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleDownload(file)}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="absolute bottom-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Badge variant="secondary" className="text-xs">
                      #{file.fileOrder + 1}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Image Preview Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-0">
          <DialogHeader className="p-6 pb-0">
            <DialogTitle className="flex items-center justify-between">
              <span>
                {selectedImage?.originalFilename || "Visualização da imagem"}
              </span>
              <div className="flex items-center gap-2">
                {selectedImage && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownload(selectedImage)}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Baixar
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.open(selectedImage?.url, "_blank")}
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Abrir
                </Button>
              </div>
            </DialogTitle>
          </DialogHeader>
          <div className="p-6 pt-0">
            {selectedImage && (
              <div className="space-y-4">
                <div className="relative w-full h-[60vh]">
                  <Image
                    src={selectedImage.url}
                    alt={selectedImage.originalFilename || "Imagem do produto"}
                    fill
                    className="object-contain"
                  />
                </div>
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>
                    <strong>Arquivo:</strong>{" "}
                    {selectedImage.originalFilename || "Sem nome"}
                  </p>
                  <p>
                    <strong>Tamanho:</strong>{" "}
                    {formatFileSize(selectedImage.size)}
                  </p>
                  <p>
                    <strong>Tipo:</strong> {selectedImage.mimeType}
                  </p>
                  <p>
                    <strong>Ordem:</strong> #{selectedImage.fileOrder + 1}
                  </p>
                  {selectedImage.isPrimary && (
                    <p>
                      <Badge variant="secondary" className="text-xs">
                        <Star className="mr-1 h-3 w-3" />
                        Imagem Principal
                      </Badge>
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
